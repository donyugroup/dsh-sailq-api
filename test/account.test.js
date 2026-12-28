import assert from 'node:assert/strict'
import test from 'node:test'
import { accountActions, accountRoute, fingerprint } from '../src/account.js'
import { legacyRegions as regions } from '../src/regions.js'

const west = { code: 'us-west', provider: 'sailq-us-west', ref: 'SAILQ_US_WEST_API_KEY' }
function fixture(t, directory = { regions }) {
  const records = new Map()
  const keys = new Map()
  const requests = []
  const store = {
    readRecord: key => records.get(key),
    modifyRecord: (key, mutate) => records.set(key, mutate(records.get(key))),
    deleteRecord: key => records.delete(key),
    resolve: key => keys.get(key),
    set: (key, value) => keys.set(key, { source: 'file', value }),
    unset: key => keys.delete(key),
  }
  const f = { records, keys, requests, status: 'pending', error: 0 }
  const code = 's'.repeat(43)
  const upgraded = 'u'.repeat(43)
  const ids = new Set()
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const req = new Request(url, options)
    const location = new URL(url)
    const region = location.searchParams.get('region')
    const path = location.pathname.split('/').pop()
    const headers = { 'X-SailQ-Region': f.overrideRegion ?? region }
    const { shared, ...body } = await req.json()
    requests.push({ path, region, shared, body })
    if (req.headers.get('authorization') === 'Bearer legacy-sg' && path === 'disconnect') {
      assert.equal(region, 'sg')
      assert.equal(shared, undefined)
      return new Response(null, { status: 204, headers })
    }
    assert.equal(shared, true)
    assert.equal(req.redirect, 'error')
    assert.equal(req.method, 'POST')
    assert.equal(location.origin, 'https://sailq.ai')
    assert.equal(req.headers.get('X-SailQ-Region'), region)
    const isUpgrade = req.headers.get('authorization') === 'Bearer ' + upgraded
    assert.equal(req.headers.get('authorization'), path === 'start' ? null : 'Bearer ' + (isUpgrade ? upgraded : code))
    assert.ok(!url.includes(code))
    if (f.error) return Response.json({ message: 'API_SECRET' }, { status: f.error, headers })
    if (path === 'start') {
      const deviceCode = records.has('dsh-sailq-api/account') ? upgraded : code
      return Response.json({ deviceCode, verificationId: fingerprint(deviceCode), expiresIn: 600 }, { headers })
    }
    if (isUpgrade && f.upgradeStatus === 'expired' && path === 'account') return new Response(null, { status: 401 })
    if (path === 'create') {
      if (f.readOnly && !isUpgrade) return new Response(null, { status: 403 })
      const id = req.headers.get('Idempotency-Key')
      assert.match(id, /^[0-9a-f]{32}$/)
      if (ids.has(id)) return new Response(null, { status: 409 })
      ids.add(id)
      if (f.lostReply) throw new Error('API_SECRET')
      return Response.json({ id: 11, name: body.name, status: 1, key: 'sk-API_SECRET-' + region }, { status: 201, headers })
    }
    if (path === 'account' && f.pause === region) await f.deferred.promise
    if (path === 'account') return Response.json({
      status: isUpgrade && f.upgradeStatus || f.status, email: isUpgrade && f.upgradeEmail || 'user@example.com',
      canCreateKeys: isUpgrade || !f.readOnly, currency: region === 'cn' ? 'CNY' : 'USD',
      quotaPerCurrencyUnit: region === 'cn' ? 70000 : 500000, wallet: { availableUnits: 87500 },
      keys: { total: 21, items: f.emptyPage === body.page ? [] : [{ id: 10, name: 'Work', status: 1, key: 'API_SECRET' }] },
    }, { headers })
    if (path === 'select') return Response.json({ key: 'sk-API_SECRET-' + region }, { headers })
    assert.equal(path, 'disconnect')
    return new Response(null, { status: 204, headers })
  })
  const workspaces = new Map(directory.regions.map(region => [region.provider, {
    async probe(key) {
      assert.equal(key, 'sk-API_SECRET-' + region.code)
      if (f.reject) throw new Error('NO_CHAT_MODELS')
    },
  }]))
  const handle = accountActions(store, workspaces, new AbortController().signal, directory)
  f.call = async (action, data, region = 'cn') => {
    const value = await handle({ action, region, ...data })
    assert.ok(!JSON.stringify(value).includes(code))
    assert.ok(!JSON.stringify(value).includes(upgraded))
    assert.ok(!JSON.stringify(value).includes('API_SECRET'))
    return value
  }
  f.authorize = async () => {
    await f.call('start', { method: 'email' })
    f.status = 'approved'
    return f.call('account')
  }
  return f
}

test('sign-in waits for approval and scopes credentials, wallet and pagination to the chosen region', async t => {
  const f = fixture(t)
  assert.equal((await f.call('account')).status, 'signedOut')
  assert.equal(f.requests.length, 0)
  const state = await f.call('start', { method: 'github' })
  assert.equal((await f.call('account')).verificationId, state.verificationId)
  assert.equal(f.records.size, 0)
  assert.deepEqual(await f.call('account', {}, 'sg'), state)
  await assert.rejects(f.call('select', { id: '10' }), /INVALID_REQUEST/)
  f.status = 'approved'
  const account = await f.call('account', { page: 2 })
  assert.equal(account.available, 1.25)
  assert.equal(account.currency, 'CNY')
  assert.equal(account.page, 2)
  assert.equal(account.total, 21)
  assert.deepEqual(f.requests.at(-1).body, { page: 2 })
  assert.equal(f.keys.size, 0)
  await f.call('select', { page: 2, id: '10' })
  assert.deepEqual(f.requests.at(-1).body, { page: 2, id: '10' })
  assert.equal(f.keys.get('SAILQ_CN_API_KEY').value, 'sk-API_SECRET-cn')
  const restored = await f.call('account')
  assert.equal(restored.selectedId, '10')
  assert.equal(restored.page, 2)
  assert.equal((await f.call('account', { page: 1 })).page, 1)
  f.emptyPage = 2
  assert.equal((await f.call('account')).page, 1)
  await f.call('disconnect')
  assert.equal(f.keys.size, 0)
  assert.equal(f.records.size, 0)
})

test('failed validation and offline logout preserve a separately configured key', async t => {
  const f = fixture(t)
  await f.authorize()
  const manual = { source: 'file', value: 'sk-manual' }
  f.keys.set('SAILQ_CN_API_KEY', manual)
  f.reject = true
  await assert.rejects(f.call('select', { id: '10' }), /NO_CHAT_MODELS/)
  assert.equal(f.keys.get('SAILQ_CN_API_KEY'), manual)
  f.reject = false
  await f.call('select', { id: '10' })
  f.keys.set('SAILQ_CN_API_KEY', manual)
  assert.equal((await f.call('account')).selectedId, '')
  f.error = 503
  await f.call('disconnect')
  assert.equal(f.keys.get('SAILQ_CN_API_KEY'), manual)
  assert.equal(f.records.size, 0)
})

test('denial, expired browser session and wrong-region responses fail closed', async t => {
  const f = fixture(t)
  await assert.rejects(f.call('start', { method: 'other' }), /INVALID_REQUEST/)
  await assert.rejects(f.call('account', {}, 'https://example.net'), /INVALID_REQUEST/)
  assert.equal(f.requests.length, 0)
  f.overrideRegion = 'sg'
  await assert.rejects(f.call('start', { method: 'google' }), /ACCOUNT_UNAVAILABLE/)
  f.overrideRegion = undefined
  await f.call('start', { method: 'google' })
  f.status = 'denied'
  assert.equal((await f.call('account')).status, 'denied')
  assert.equal(f.records.size, 0)
  await f.authorize()
  f.error = 401
  assert.equal((await f.call('select', { id: '10' })).status, 'expired')
  assert.equal(f.records.size, 0)
  assert.equal(f.keys.size, 0)
})

test('owner route rejects malformed requests and never returns raw exception messages', async () => {
  const route = accountRoute(async () => { throw new Error('sk-API_SECRET') })
  const send = (data, type = 'application/json') => route.fetch(new Request('https://localhost' + route.path, {
    method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': type },
  }))
  assert.equal((await send({}, 'text/plain')).status, 415)
  assert.equal((await send({})).status, 400)
  const response = await send({ type: 'client-request', method: 'sailq/account', rpcId: '1', payload: {} })
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.equal((await response.json()).result.error.message, 'FAILED')
})

test('cancel queued behind an approval leaves no active device grant', async t => {
  const f = fixture(t)
  await f.call('start', { method: 'google' })
  f.status = 'approved'
  const [approval, cancellation] = await Promise.all([f.call('account'), f.call('disconnect')])
  assert.equal(approval.status, 'approved')
  assert.equal(cancellation.status, 'signedOut')
  assert.equal(f.records.size, 0)
  assert.equal((await f.call('account')).status, 'signedOut')
  assert.deepEqual(f.requests.map(request => request.path), ['start', 'account', 'disconnect'])
})

test('one grant covers both nodes, same numeric key IDs keep separate selections and sign out together', async t => {
  const f = fixture(t)
  await f.authorize()
  await Promise.all([f.call('select', { id: '10' }, 'sg'), f.call('select', { id: '10' }, 'cn')])
  const sg = await f.call('account', {}, 'sg')
  const cn = await f.call('account', {}, 'cn')
  assert.equal(sg.email, cn.email)
  assert.equal(sg.available, 0.175)
  assert.equal(cn.available, 1.25)
  assert.equal(sg.selectedId, '10')
  assert.equal(cn.selectedId, '10')
  assert.equal(f.keys.get('SAILQ_SG_API_KEY').value, 'sk-API_SECRET-sg')
  assert.equal(f.keys.get('SAILQ_CN_API_KEY').value, 'sk-API_SECRET-cn')
  assert.equal(f.requests.filter(r => r.path === 'start').length, 1)
  assert.equal(f.records.size, 1)
  await f.call('disconnect', {}, 'sg')
  assert.equal(f.keys.size, 0)
  assert.equal((await f.call('account')).status, 'signedOut')
})

test('inactive node keeps the shared login and never borrows a wallet or creates a key', async t => {
  const f = fixture(t)
  await f.call('start', { method: 'email' })
  f.status = 'inactive'
  assert.deepEqual(await f.call('account'), { status: 'inactive', email: 'user@example.com' })
  f.status = 'approved'
  assert.equal((await f.call('account', {}, 'sg')).currency, 'USD')
  assert.equal(f.keys.size, 0)
  assert.equal(f.requests.filter(r => r.path === 'start').length, 1)
})

test('upgrade requires explicit approval and never presents the legacy token to another node', async t => {
  const f = fixture(t)
  const legacy = 'dsh-sailq-api/sg'
  f.records.set(legacy, { kind: 'grant', payload: { token: 'legacy-sg' } })
  f.keys.set('SAILQ_SG_API_KEY', { source: 'file', value: 'sk-existing' })
  assert.equal((await f.call('account')).status, 'upgrade')
  assert.equal(f.requests.length, 0)
  await f.call('start', { method: 'existing' })
  f.status = 'approved'
  await f.call('account')
  assert.deepEqual(f.requests.at(-1), { path: 'disconnect', region: 'sg', body: {}, shared: undefined })
  assert.equal(f.records.has(legacy), false)
  assert.equal(f.keys.get('SAILQ_SG_API_KEY').value, 'sk-existing')
})

test('a background balance requires a shared grant and omits key data', async t => {
  const f = fixture(t)
  await assert.rejects(f.call('balance'), /INVALID_REQUEST/)
  await f.call('start', { method: 'google' })
  await assert.rejects(f.call('balance', {}, 'sg'), /INVALID_REQUEST/)
  assert.equal(f.requests.length, 1)
  f.status = 'approved'
  await f.call('account')
  assert.deepEqual(await f.call('balance', {}, 'sg'), {
    status: 'approved', email: 'user@example.com', available: 0.175, currency: 'USD',
  })
  f.status = 'inactive'
  assert.deepEqual(await f.call('balance', {}, 'sg'), { status: 'inactive', email: 'user@example.com' })
  f.error = 401
  await assert.rejects(f.call('balance', {}, 'sg'))
  f.error = 0
  f.status = 'approved'
  assert.equal((await f.call('account')).status, 'approved')
  assert.equal(f.keys.size, 0)
})

test('a slow second wallet cannot delay selection or return stale data after sign-out', async t => {
  const f = fixture(t)
  await f.authorize()
  f.pause = 'sg'
  f.deferred = Promise.withResolvers()
  const balance = f.call('balance', {}, 'sg')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.requests.at(-1).region, 'sg')
  await f.call('select', { id: '10' })
  await f.call('disconnect')
  f.deferred.resolve()
  await assert.rejects(balance, /INVALID_REQUEST/)
  assert.equal(f.records.size, 0)
  assert.equal(f.keys.size, 0)
})

const draft = { name: 'DeepSeek Harness', requestId: 'a'.repeat(32) }

test('create requires approval and a valid name, binds only the chosen region and returns no secret', async t => {
  const f = fixture(t)
  await assert.rejects(f.call('create', draft), /INVALID_REQUEST/)
  await f.authorize()
  await assert.rejects(f.call('create', { ...draft, name: ' bad' }), /INVALID_REQUEST/)
  await assert.rejects(f.call('create', { ...draft, requestId: '1' }), /INVALID_REQUEST/)
  const result = await f.call('create', draft, 'sg')
  assert.deepEqual(result, { status: 'connected', created: { id: '11', name: draft.name, active: true } })
  assert.deepEqual(f.requests.at(-1), { path: 'create', region: 'sg', body: { name: draft.name }, shared: true })
  assert.equal(f.keys.size, 1)
  assert.ok(f.keys.has('SAILQ_SG_API_KEY'))
  assert.equal((await f.call('account', {}, 'sg')).selectedId, '11')
  await f.call('disconnect')
  assert.equal(f.keys.size, 0)
})

test('a lost create response can be retried with the same ID, never silently creates a second key', async t => {
  const f = fixture(t)
  await f.authorize()
  f.lostReply = true
  await assert.rejects(f.call('create', draft), /CREATE_UNCERTAIN/)
  await assert.rejects(f.call('create', draft), /CREATE_REPLAY/)
  assert.equal(f.keys.size, 0)
})

test('an upstream creation followed by a failed model probe preserves the working connection', async t => {
  const f = fixture(t)
  await f.authorize()
  await f.call('select', { id: '10' })
  f.reject = true
  assert.equal((await f.call('create', draft)).status, 'created')
  assert.equal((await f.call('account')).selectedId, '10')
  assert.equal(f.requests.filter(r => r.path === 'create').length, 1)
})

test('only the same account may upgrade a shared grant; cancel, denial and expiry retain both selections', async t => {
  const f = fixture(t)
  f.readOnly = true
  assert.equal((await f.authorize()).canCreateKeys, false)
  await f.call('select', { id: '10' }, 'sg')
  await f.call('select', { id: '10' }, 'cn')
  await assert.rejects(f.call('create', draft), /CREATE_DENIED/)
  for (const status of ['cancel', 'denied', 'expired', 'other account', 'approved']) {
    f.upgradeEmail = status === 'other account' ? 'other@example.com' : undefined
    f.upgradeStatus = status === 'other account' ? 'approved' : status
    assert.equal((await f.call('upgrade', { method: 'existing' })).status, 'pending')
    await assert.rejects(f.call('create', draft), /INVALID_REQUEST/)
    const account = await f.call(status === 'cancel' ? 'cancel' : 'account')
    assert.equal(account.email, 'user@example.com')
    assert.equal(account.canCreateKeys, status === 'approved')
    assert.equal(account.selectedId, '10')
    assert.equal((await f.call('account', {}, 'sg')).selectedId, '10')
  }
  assert.equal((await f.call('create', draft)).status, 'connected')
  await f.call('disconnect')
  assert.equal(f.keys.size, 0)
})

test('all-region grant works across activation, selection, creation and removal of a third node', async t => {
  const directory = { regions: [...regions, west], allRegions: true }
  const f = fixture(t, directory)
  await f.authorize()
  await f.call('select', { id: '10' }, 'sg')
  f.status = 'inactive'
  assert.equal((await f.call('balance', {}, west.code)).status, 'inactive')
  assert.equal(f.requests.at(-1).body.walletOnly, true)
  assert.equal(f.keys.has(west.ref), false)
  f.status = 'approved'
  await f.call('select', { id: '10' }, west.code)
  assert.equal((await f.call('account', {}, west.code)).selectedId, '10')
  assert.equal((await f.call('create', draft, west.code)).status, 'connected')
  assert.equal((await f.call('account', {}, 'sg')).selectedId, '10')
  assert.equal(f.keys.size, 2)
  directory.regions = regions
  directory.allRegions = false // A directory outage must not downgrade an existing token.
  await assert.rejects(f.call('account', {}, west.code), /INVALID_REQUEST/)
  await f.call('disconnect')
  assert.equal(f.keys.size, 0)
  assert.equal(f.requests.filter(r => r.path === 'start').length, 1)
  assert.ok(f.requests.every(r => r.shared && r.body.allRegions))
})

test('old two-node approval cannot reach a new node until explicit same-account approval', async t => {
  const directory = { regions: [...regions, west], allRegions: false }
  const f = fixture(t, directory)
  await f.authorize()
  await f.call('select', { id: '10' }, 'cn')
  directory.allRegions = true
  assert.equal((await f.call('account', {}, west.code)).status, 'scopeRequired')
  assert.equal((await f.call('balance', {}, west.code)).status, 'scopeRequired')
  await assert.rejects(f.call('select', { id: '10' }, west.code), /INVALID_REQUEST/)
  await assert.rejects(f.call('create', draft, west.code), /INVALID_REQUEST/)
  assert.ok(f.requests.every(r => r.region !== west.code))
  for (const status of ['denied', 'approved']) {
    const login = await f.call('upgrade', { method: 'existing' }, west.code)
    assert.equal(login.allRegions, true)
    f.upgradeStatus = status
    const result = await f.call('account', {}, west.code)
    assert.equal(result.status, status === 'approved' ? 'approved' : 'scopeRequired')
    assert.equal((await f.call('account')).selectedId, '10')
  }
  assert.ok(f.requests.filter(r => r.region === west.code).every(r => r.body.allRegions))
  assert.equal(f.requests.at(-1).body.allRegions, true)
})
