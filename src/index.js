import { accountActions, accountRoute, fingerprint } from './account.js'
import { priceList } from './pricing.js'
import { fetchCatalog, normalizeKey, profile, publicData, publicDirectory } from './catalog.js'
import { discoverRegions, legacyRegions } from './regions.js'

export const name = 'dsh-sailq-api'
export const inject = ['llm', 'piAiProviders']

function workspace(ctx, region, parent) {
  const controller = new AbortController()
  const lifetime = AbortSignal.any([parent, controller.signal])
  const { provider, ref } = region
  let registration
  let capabilities = []
  let staged
  let generation = 0
  let directory
  let billing

  // Reuse the public directory from discovery. Billing metadata is only
  // requested in the settings panel, never on the inference path.
  async function readDirectory(node, signal, timeoutMs) {
    const rows = await publicDirectory(node, signal, timeoutMs)
    const changes = rows.map(row => Date.parse(row?.priceChangeAt || row?.priceSchedule?.nextChangeAt))
      .filter(Number.isFinite)
    directory = rows.length ? { rows, expires: Math.min(Date.now() + 30_000, ...changes) } : undefined
    return rows
  }

  async function prices() {
    if (!capabilities.length) return []
    const [config, rows] = await Promise.all([
      billing?.expires > Date.now() ? billing.config : publicData(region, 'config', lifetime),
      directory?.expires > Date.now() ? directory.rows : readDirectory(region, lifetime),
    ])
    if (config && billing?.config !== config) billing = { config, expires: Date.now() + 30_000 }
    return priceList(region, config, rows, capabilities)
  }

  function withdraw() {
    registration?.()
    registration = undefined
    capabilities = []
  }

  function checkRoute() {
    if (!registration && ctx.llm.listProviders().some(item => item.id === provider)) {
      throw new Error('ROUTE_IN_USE')
    }
  }

  // A probe must never replace a working route. Reuse its metadata only when
  // DSH confirms the exact same key was saved to this workspace's reference.
  async function probe(key, signal) {
    checkRoute()
    const models = await fetchCatalog(region, key, AbortSignal.any([signal, lifetime]), readDirectory)
    lifetime.throwIfAborted()
    if (!models.length) throw new Error('NO_CHAT_MODELS')
    staged = { digest: fingerprint(normalizeKey(key)), models, expires: Date.now() + 30_000 }
    return models
  }

  async function refresh(signal, changed = false) {
    const current = ++generation
    if (changed) withdraw()
    // Headless disables the local store. Follow the same launch snapshot as pi-ai.
    const store = ctx.get('credentials')
    const env = ctx.get('launchEnvironment')
    const credential = store ? await store.resolve(ref)
      : env ? env.get(ref) : process.env[ref] && { value: process.env[ref] }
    if (current !== generation || lifetime.aborted) return []
    if (!credential) {
      withdraw()
      return []
    }
    checkRoute()
    const key = normalizeKey(credential.value)
    const cached = staged
    staged = undefined
    let models
    try {
      models = cached && cached.expires > Date.now() && cached.digest === fingerprint(key)
        ? cached.models
        : await fetchCatalog(region, key, AbortSignal.any([signal, lifetime]), readDirectory)
    } catch (error) {
      if (current === generation && !lifetime.aborted && /^HTTP_(401|403)$/.test(error.message)) withdraw()
      throw error
    }
    if (current !== generation || lifetime.aborted || signal.aborted) return []
    if (!models.length) {
      withdraw()
      throw new Error('NO_CHAT_MODELS')
    }
    checkRoute()
    const config = profile(region, models)
    if (registration) registration.replace(config)
    else registration = ctx.piAiProviders.register(provider, config)
    // DSH's web catalog omits context and input types. Only expose metadata
    // for models we actually registered, never a probe or fallback limits.
    capabilities = models.map(({ id, contextWindow, input }) =>
      ({ id, contextWindow, vision: input.includes('image') }))
    ctx.emit('llm/models-updated', provider)
    return models
  }

  async function syncCredential() {
    try {
      await refresh(lifetime, true)
    } catch {
      if (!lifetime.aborted) ctx.logger.warn('SailQ: could not load %s. Check the workspace key and refresh in Settings → SailQ.', provider)
    }
  }

  function dispose() {
    controller.abort()
    ++generation
    withdraw()
    ctx.emit('llm/models-updated', provider)
  }

  return { region, probe, refresh, syncCredential, prices, dispose, capabilities: () => capabilities }
}

export function apply(ctx) {
  // Web loads its on-disk credentials asynchronously. Wait for the service
  // before looking up keys, including after the host reloads that service.
  if (ctx.get('profileContext')?.name === 'headless') return mount(ctx)
  ctx.inject(['credentials'], child => mount(child))
}

async function mount(ctx) {
  const controller = new AbortController()
  ctx.effect(() => () => controller.abort(), 'SailQ catalog lifetime')
  const workspaces = new Map()
  const directory = { regions: legacyRegions, allRegions: false, refresh }
  let loading
  let expires = 0

  // Reconcile by provider, not list position. Preserve healthy registrations
  // across reordering and transient outages, retire removed routes immediately.
  async function reconcile() {
    let stale = false
    try {
      Object.assign(directory, await discoverRegions(controller.signal))
    } catch {
      stale = true
    }
    controller.signal.throwIfAborted()
    const { regions } = directory
    for (const [provider, target] of workspaces) {
      const next = regions.find(node => node.provider === provider)
      if (!next || ['baseURL', 'name', 'currency'].some(field => target.region[field] !== next[field])) {
        target.dispose()
        workspaces.delete(provider)
      }
    }
    const added = []
    for (const node of regions) {
      if (workspaces.has(node.provider)) continue
      const target = workspace(ctx, node, controller.signal)
      workspaces.set(node.provider, target)
      added.push(target.syncCredential())
    }
    await Promise.all(added)
    directory.stale = stale
    expires = Date.now() + (stale ? 5000 : 30_000)
  }

  async function refresh(force = false) {
    if (force || expires <= Date.now() || loading) {
      loading ??= reconcile().finally(() => { loading = undefined })
      await loading
    }
    return {
      regions: directory.regions.map(({ code, label, host, currency, ref, provider }) =>
        ({ code, label, host, currency, ref, provider })),
      allRegions: directory.allRegions, stale: directory.stale,
    }
  }

  if (ctx.get('credentials')) {
    const handle = accountActions(ctx.credentials, workspaces, controller.signal, directory)
    ctx.inject(['connection'], child => child.connection.fetch.register(accountRoute(handle)))
  }

  ctx.llm.registerModelDiscovery(name, async (request, signal) => {
    const target = workspaces.get(request.provider)
    // The caller can choose a workspace, never the destination of a stored key.
    if (!target || request.baseURL !== undefined) throw new Error('INVALID_WORKSPACE')
    const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal
    const models = request.apiKey === undefined
      ? await target.refresh(combined)
      : await target.probe(request.apiKey, combined)
    return models.map(({ id, name, contextWindow, maxTokens, input }) =>
      ({ id, name, contextWindow, maxTokens, inputModalities: input }))
  })

  ctx.on('credentials/reference-updated', ref => {
    const region = directory.regions.find(item => item.ref === ref)
    if (region) return workspaces.get(region.provider)?.syncCredential()
  })
  // Headless tasks resolve their model immediately after boot.
  await refresh()
}
