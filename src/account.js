import { createHash } from 'node:crypto'
import { normalizeKey } from './catalog.js'
import { legacyRegions, legacyScope, reference } from './regions.js'

const scope = grant => grant?.allRegions ? { shared: true, allRegions: true } : { shared: true }
const covers = (grant, node) => grant?.allRegions || legacyScope(node)

export const fingerprint = value => createHash('sha256').update(value).digest('hex')

async function request(region, action, token, body, lifetime, requestId) {
  const headers = { 'Content-Type': 'application/json', 'X-SailQ-Region': region.code }
  if (requestId) headers['Idempotency-Key'] = requestId
  if (token) headers.Authorization = 'Bearer ' + token
  const response = await fetch('https://sailq.ai/api/v1/harness/' + action + '?region=' + region.code, {
    method: 'POST', redirect: 'error', headers, body: JSON.stringify(body),
    signal: AbortSignal.any([lifetime, AbortSignal.timeout(12_000)]),
  }).catch(() => { throw new Error('NETWORK') })
  if (response.status === 401) throw new Error('EXPIRED')
  if (response.status === 429) throw new Error('HTTP_429')
  if (action === 'create' && response.status === 403) throw new Error('CREATE_DENIED')
  if (action === 'create' && response.status === 409) throw new Error('CREATE_REPLAY')
  if (response.status === 404 && action === 'select') throw new Error('KEY_UNAVAILABLE')
  if (!response.ok || response.headers.get('X-SailQ-Region') !== region.code) throw new Error('ACCOUNT_UNAVAILABLE')
  if (response.status === 204) return
  return response.json().catch(() => { throw new Error('ACCOUNT_UNAVAILABLE') })
}

// Return only fields intended for display. Grant tokens, raw API keys, and
// error bodies never pass through the webview or the login URL.
function walletSummary(account) {
  const { status, email, currency, quotaPerCurrencyUnit, wallet } = account
  if (typeof email !== 'string' || !email) throw new Error('ACCOUNT_UNAVAILABLE')
  if (status === 'inactive') return { status, email }
  if (status !== 'approved' || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency) ||
      !Number.isSafeInteger(quotaPerCurrencyUnit) || quotaPerCurrencyUnit <= 0 ||
      !Number.isSafeInteger(wallet?.availableUnits)) {
    throw new Error('ACCOUNT_UNAVAILABLE')
  }
  return { status, email, currency, available: wallet.availableUnits / quotaPerCurrencyUnit }
}

function summary(account, page, selectedId) {
  const wallet = walletSummary(account)
  if (wallet.status === 'inactive') return wallet
  const { keys } = account
  if (!Array.isArray(keys?.items)) throw new Error('ACCOUNT_UNAVAILABLE')
  return {
    ...wallet, page, selectedId,
    canCreateKeys: typeof account.canCreateKeys === 'boolean' ? account.canCreateKeys : undefined,
    total: keys.total,
    keys: keys.items.map(({ id, name, status }) => ({ id: String(id), name, active: status === 1 })),
  }
}

export function accountActions(credentials, workspaces, lifetime, directory = { regions: legacyRegions }) {
  const record = 'dsh-sailq-api/account'
  const save = payload => credentials.modifyRecord(record, () => ({ kind: 'grant', payload }))
  let pending
  let queue = Promise.resolve()

  // v0.2 approvals were for one region. Never present an old token to
  // another node. Retire the old sessions only after the new consent.
  async function legacyGrants() {
    const grants = []
    for (const region of legacyRegions) {
      const name = 'dsh-sailq-api/' + region.code
      const entry = await credentials.readRecord(name)
      if (entry?.kind === 'grant' && entry.payload?.token) grants.push({ region, name, token: entry.payload.token })
    }
    return grants
  }

  // The persisted scope, never the latest public config, determines which
  // endpoints can receive an existing device token.
  function home(grant, region) {
    return covers(grant, region) ? region : directory.regions.find(legacyScope) ?? legacyRegions[0]
  }

  async function revoke(grant, region) {
    if (grant) await request(home(grant, region), 'disconnect', grant.token, scope(grant), lifetime).catch(() => {})
  }

  // Loading another wallet must not delay key validation, cancel a login or
  // change the active grant. Never poll with a pending or legacy token here.
  async function balance(region) {
    const entry = await credentials.readRecord(record)
    const token = entry?.kind === 'grant' && entry.payload?.token
    if (!token) throw new Error('INVALID_REQUEST')
    if (!covers(entry.payload, region)) return { status: 'scopeRequired' }
    const body = entry.payload.allRegions ? { ...scope(entry.payload), walletOnly: true } : { shared: true, page: 1 }
    const data = await request(region, 'account', token, body, lifetime)
    if ((await credentials.readRecord(record))?.payload?.token !== token) throw new Error('INVALID_REQUEST')
    return walletSummary(data)
  }

  async function handle(region, { action, page: requestedPage, id, method, name, requestId }) {
    const stored = await credentials.readRecord(record)
    const grant = stored?.kind === 'grant' ? stored.payload : undefined
    const selection = grant?.selections?.[region.code]
    const initialPage = action === 'account' ? selection?.page ?? 1 : 1
    const page = requestedPage === undefined ? initialPage : requestedPage
    if (!Number.isInteger(page) || page < 1 || page > 10000) throw new Error('INVALID_REQUEST')
    const active = pending ?? grant
    const token = active?.token
    const api = (endpoint, body = {}) => request(region, endpoint, token, { ...body, ...scope(active) }, lifetime)
    // Cancelling a permission upgrade must leave both the old grant and its keys intact.
    if (action === 'cancel') {
      await revoke(pending, region)
      pending = undefined
      return handle(region, { action: 'account' })
    }
    if (action === 'disconnect') {
      await Promise.all([revoke(pending, region), revoke(grant, region)]) // Local sign-out still works offline.
      pending = undefined
      if (grant) {
        // Include keys for nodes removed from the public directory.
        for (const [code, choice] of Object.entries(grant.selections ?? {})) {
          const ref = reference(code)
          const key = await credentials.resolve(ref)
          if (key?.source === 'file' && choice.digest === fingerprint(key.value)) await credentials.unset(ref)
        }
        await credentials.deleteRecord(record)
      }
      return { status: 'signedOut' }
    }

    async function connect(key, selectedId, selectedPage) {
      const target = workspaces.get(region.provider)
      await target.probe(key, lifetime)
      if (target !== workspaces.get(region.provider)) throw new Error('INVALID_REQUEST')
      lifetime.throwIfAborted()
      await credentials.set(region.ref, key)
      const choice = { selectedId, page: selectedPage, digest: fingerprint(key) }
      await save({ ...grant, selections: { ...grant.selections, [region.code]: choice } })
    }
    async function restoreAccess() {
      pending = undefined
      const restored = await handle(region, { action: 'account' })
      return { ...restored, upgradeFailed: ['approved', 'scopeRequired'].includes(restored.status) }
    }

    try {
      if (action === 'start' || action === 'upgrade') {
        const upgrade = action === 'upgrade'
        if (pending || upgrade !== Boolean(grant) || (upgrade && method !== 'existing') ||
            !['google', 'github', 'email', 'existing'].includes(method)) throw new Error('INVALID_REQUEST')
        const allRegions = Boolean(directory.allRegions || grant?.allRegions)
        if (!allRegions && !legacyScope(region)) throw new Error('ACCOUNT_UNAVAILABLE')
        const previous = upgrade ? walletSummary(await request(home(grant, region), 'account', grant.token,
          { ...scope(grant), page: 1 }, lifetime)) : undefined
        const { deviceCode, verificationId, expiresIn } = await request(region, 'start', null, scope({ allRegions }), lifetime)
        if (!/^[\w-]{43}$/.test(deviceCode) || fingerprint(deviceCode) !== verificationId ||
            !Number.isInteger(expiresIn) || expiresIn < 1 || expiresIn > 600) throw new Error('ACCOUNT_UNAVAILABLE')
        const state = { status: 'pending', verificationId, method, allRegions, origin: region.code, expires: Date.now() + expiresIn * 1000 }
        pending = { token: deviceCode, state, allRegions, email: previous?.email }
        return state
      }
      if (!token && action === 'account') return { status: (await legacyGrants()).length ? 'upgrade' : 'signedOut' }
      if (!token) throw new Error('INVALID_REQUEST')
      if (!covers(active, region)) {
        if (action !== 'account') throw new Error('INVALID_REQUEST')
        return pending?.state ?? { status: 'scopeRequired' }
      }
      if (action === 'create' && grant && !pending) {
        if (typeof name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 _.-]{0,31}$/.test(name) ||
            typeof requestId !== 'string' || !/^[a-f0-9]{32}$/.test(requestId)) throw new Error('INVALID_REQUEST')
        const created = await request(region, 'create', token, { ...scope(grant), name }, lifetime, requestId).catch(error => {
          if (['NETWORK', 'ACCOUNT_UNAVAILABLE'].includes(error.message)) throw new Error('CREATE_UNCERTAIN')
          throw error
        })
        if (!Number.isSafeInteger(created?.id) || created.id <= 0 || typeof created.name !== 'string') {
          throw new Error('CREATE_REPLAY')
        }
        // Only the host receives the secret. A successful create is final even
        // if validation fails, so the UI offers selection instead of a retry.
        const key = { id: String(created.id), name: created.name, active: created.status === 1 }
        if (key.active) {
          try {
            await connect(normalizeKey(created.key), key.id, 1)
            return { status: 'connected', created: key }
          } catch {
            lifetime.throwIfAborted()
          }
        }
        return { status: 'created', created: key }
      }
      if (action === 'select' && grant && !pending && typeof id === 'string' && /^[1-9]\d*$/.test(id)) {
        const key = normalizeKey((await api('select', { page, id })).key)
        await connect(key, id, page)
        return { status: 'connected', selectedId: id }
      }
      if (action !== 'account') throw new Error('INVALID_REQUEST')
      if (pending && pending.state.expires <= Date.now()) throw new Error('EXPIRED')
      const account = await api('account', { page })
      if (pending && account.status === 'pending') return pending.state
      if (pending && account.status === 'denied') {
        if (grant) return restoreAccess()
        pending = undefined
        return { status: 'denied' }
      }
      const key = await credentials.resolve(region.ref)
      const selectedId = key?.source === 'file' && selection?.digest === fingerprint(key.value) ? selection.selectedId : ''
      let result = summary(account, page, selectedId)
      if (page > 1 && result.status === 'approved' && !result.keys.length) {
        result = summary(await api('account', { page: 1 }), 1, selectedId)
      }
      if (pending) {
        if (grant && (result.email !== pending.email || !account.canCreateKeys)) {
          await api('disconnect').catch(() => {})
          return restoreAccess()
        }
        await save({ token, allRegions: pending.allRegions, selections: grant?.selections ?? {} })
        pending = undefined
        await revoke(grant, region)
        for (const old of await legacyGrants()) {
          await request(old.region, 'disconnect', old.token, {}, lifetime).catch(() => {})
          await credentials.deleteRecord(old.name)
        }
      }
      return result
    } catch (error) {
      if (error.message !== 'EXPIRED') throw error
      if (pending && grant) return restoreAccess()
      pending = undefined
      if (grant) await credentials.deleteRecord(record)
      return { status: 'expired' }
    }
  }

  return async payload => {
    if (payload?.action === 'regions') return directory.refresh(payload.force === true)
    const region = directory.regions.find(item => item.code === payload?.region)
    if (!region) throw new Error('INVALID_REQUEST')
    if (payload.action === 'prices') return workspaces.get(region.provider).prices()
    if (payload.action === 'capabilities') return workspaces.get(region.provider).capabilities()
    if (payload.action === 'balance') return balance(region)
    // All nodes share one grant. Serialize selection updates and sign-out
    // so an in-flight poll cannot restore a disconnected session.
    const task = queue.then(() => handle(region, payload))
    queue = task.catch(() => {})
    return task
  }
}

const safeError = /^(?:HTTP_\d{3}|CREATE_UNCERTAIN|CREATE_REPLAY|CREATE_DENIED|KEY_UNAVAILABLE|ACCOUNT_UNAVAILABLE|NETWORK|TIMEOUT|NO_CHAT_MODELS|INVALID_KEY|ROUTE_IN_USE|INVALID_RESPONSE)$/

// Exact /api routes use the Harness connection's owner-only access check.
export function accountRoute(handle) {
  return {
    path: '/api/sailq/account', methods: ['POST'], requestBody: 'buffered',
    async fetch(request) {
      if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return new Response(null, { status: 415 })
      const message = await request.json().catch(() => null)
      if (message?.type !== 'client-request' || message.method !== 'sailq/account' || typeof message.rpcId !== 'string') {
        return new Response(null, { status: 400 })
      }
      let result
      try {
        result = { ok: true, value: await handle(message.payload) }
      } catch (error) {
        const message = safeError.test(error?.message) ? error.message : 'FAILED'
        result = { ok: false, error: { code: 'sailq', message, details: { issues: [] } } }
      }
      return Response.json({ type: 'server-response', rpcId: message.rpcId, result }, { headers: { 'Cache-Control': 'no-store' } })
    },
  }
}
