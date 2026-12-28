import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, name } from '../src/index.js'

async function host(t, initial = {}) {
  const keys = new Map(Object.entries(initial))
  const routes = new Map()
  const calls = []
  const events = {}
  const fixture = {
    keys, routes, calls,
    reply: () => Response.json({ data: [{ id: 'test/chat' }] }),
    update: ref => events['credentials/reference-updated'](ref),
  }
  t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
    if (url === 'https://sailq.ai/api/v1/config') {
      assert.equal(headers?.Authorization, undefined)
      if (!fixture.items) return new Response(null, { status: 503 })
      return Response.json({ harnessAllRegions: true, regions: { current: 'sg', items: fixture.items } },
        { headers: { 'X-SailQ-Region': 'sg' } })
    }
    if (!headers?.Authorization) return Response.json({ models: [] })
    calls.push([url, headers.Authorization])
    return fixture.reply()
  })
  const ctx = {
    get: service => ctx[service],
    inject: (deps, mount) => { if (deps.every(dep => ctx[dep])) fixture.start = mount(ctx) },
    effect: setup => { fixture.stop = setup() },
    on: (event, fn) => { events[event] = fn },
    emit: () => {},
    logger: { warn: () => {} },
    connection: { fetch: { register(route) {
      fixture.regions = async (force = true) => {
        const response = await route.fetch(new Request('https://dsh.test/api/sailq/account', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ type: 'client-request', method: 'sailq/account', rpcId: '1', payload: { action: 'regions', force } }),
        }))
        return (await response.json()).result.value
      }
    } } },
    credentials: { resolve: async ref => keys.has(ref) ? { value: keys.get(ref) } : undefined },
    llm: {
      listProviders: () => [...routes.keys()].map(id => ({ id })),
      registerModelDiscovery(ns, fn) {
        assert.equal(ns, name)
        fixture.discover = (options = {}) => fn({ provider: 'sailq-sg', ...options })
      },
    },
    piAiProviders: {
      register(id, config) {
        routes.set(id, config)
        const dispose = () => routes.delete(id)
        dispose.replace = next => routes.set(id, next)
        return dispose
      },
    },
  }
  apply(ctx)
  await fixture.start
  return fixture
}

test('startup without a key is idle, previewing a key never publishes it', async t => {
  const f = await host(t)
  assert.equal(f.calls.length, 0)
  await assert.rejects(f.discover({ provider: 'other' }), /INVALID_WORKSPACE/)
  await assert.rejects(f.discover({ baseURL: 'https://example.org/' }), /INVALID_WORKSPACE/)
  assert.equal(f.calls.length, 0)
  await f.discover({ apiKey: 'sk-draft' })
  assert.equal(f.routes.size, 0)
  f.keys.set('SAILQ_SG_API_KEY', 'sk-draft')
  await f.update('SAILQ_SG_API_KEY')
  assert.equal(f.calls.length, 1)
  const route = f.routes.get('sailq-sg')
  assert.equal(route.apiKeyEnv, 'SAILQ_SG_API_KEY')
  assert.equal(route.baseURL, 'https://sg.sailq.ai/v1')
  assert.ok(!JSON.stringify(route).includes('sk-draft'))
})

test('workspace credentials are isolated and removed independently', async t => {
  const f = await host(t, { SAILQ_SG_API_KEY: 'sk-a', SAILQ_CN_API_KEY: 'sk-b' })
  assert.equal(f.routes.size, 2)
  assert.deepEqual(f.calls, [
    ['https://sg.sailq.ai/v1/models', 'Bearer sk-a'],
    ['https://api.sailq.cn/v1/models', 'Bearer sk-b'],
  ])
  f.keys.delete('SAILQ_CN_API_KEY')
  await f.update('SAILQ_CN_API_KEY')
  assert.deepEqual([...f.routes.keys()], ['sailq-sg'])
  await f.discover({ apiKey: 'sk-preview' })
  f.keys.set('SAILQ_SG_API_KEY', 'sk-changed')
  await f.update('SAILQ_SG_API_KEY')
  assert.equal(f.calls.at(-1)[1], 'Bearer sk-changed')
})

test('bad draft and transient failure preserve models, revoked key and empty catalog withdraw them', async t => {
  const f = await host(t, { SAILQ_SG_API_KEY: 'sk-real' })
  f.reply = () => new Response(null, { status: 401 })
  await assert.rejects(f.discover({ apiKey: 'sk-draft' }), /HTTP_401/)
  assert.equal(f.routes.size, 1)
  f.reply = () => new Response(null, { status: 503 })
  await assert.rejects(f.discover(), /HTTP_503/)
  assert.equal(f.routes.size, 1)
  f.reply = () => new Response(null, { status: 403 })
  await assert.rejects(f.discover(), /HTTP_403/)
  assert.equal(f.routes.size, 0)
  f.reply = () => Response.json({ data: [{ id: 'm' }] })
  await f.discover()
  f.reply = () => Response.json({ data: [] })
  await assert.rejects(f.discover(), /NO_CHAT_MODELS/)
  assert.equal(f.routes.size, 0)
})

test('a slow response cannot re-enable a disconnected workspace or overwrite a new key', async t => {
  const f = await host(t, { SAILQ_SG_API_KEY: 'sk-first' })
  const delayed = Promise.withResolvers()
  f.reply = () => delayed.promise
  const pending = f.discover()
  await new Promise(resolve => setImmediate(resolve))
  f.keys.delete('SAILQ_SG_API_KEY')
  await f.update('SAILQ_SG_API_KEY')
  delayed.resolve(Response.json({ data: [{ id: 'old' }] }))
  await pending
  assert.equal(f.routes.size, 0)
  f.routes.set('sailq-sg', { existing: true })
  await assert.rejects(f.discover({ apiKey: 'sk-test' }), /ROUTE_IN_USE/)
  assert.deepEqual(f.routes.get('sailq-sg'), { existing: true })
})

test('directory refresh adds and retires routes, survives outages and cannot revive a removed node', async t => {
  const sg = { code: 'sg', apiUrl: 'https://sg.sailq.ai/v1', currency: 'USD' }
  const west = { code: 'us-west', apiUrl: 'https://us-west.sailq.ai/v1/', name: 'US West', currency: 'USD', allowNewWorkspaces: false }
  const f = await host(t, { SAILQ_SG_API_KEY: 'sk-east', SAILQ_US_WEST_API_KEY: 'sk-west' })
  assert.equal((await f.regions(false)).stale, true)
  assert.equal(f.routes.size, 1)
  f.items = [sg, west]
  const loaded = await f.regions()
  assert.equal(loaded.stale, false)
  assert.equal(loaded.allRegions, true)
  assert.equal(loaded.regions[1].label, 'US West')
  assert.equal(f.routes.get('sailq-us-west').apiKeyEnv, 'SAILQ_US_WEST_API_KEY')
  assert.deepEqual(f.calls.at(-1), ['https://us-west.sailq.ai/v1/models', 'Bearer sk-west'])
  f.items = [west, sg]
  assert.equal((await f.regions()).regions[0].code, 'us-west')
  assert.equal(f.calls.length, 2)
  f.items = null
  assert.equal((await f.regions()).stale, true)
  assert.equal(f.routes.size, 2)
  const delayed = Promise.withResolvers()
  f.reply = () => delayed.promise
  const pending = f.discover({ provider: 'sailq-us-west' })
  await new Promise(resolve => setImmediate(resolve))
  f.items = [sg]
  assert.equal((await f.regions()).regions.length, 1)
  delayed.resolve(Response.json({ data: [{ id: 'retired' }] }))
  await pending
  assert.deepEqual([...f.routes.keys()], ['sailq-sg'])
  await assert.rejects(f.discover({ provider: 'sailq-us-west' }), /INVALID_WORKSPACE/)
})
