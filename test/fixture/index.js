import { createHash } from 'node:crypto'

// Test-only plugin loaded inside a disposable DSH process. No network required.
if (process.env.SAILQ_FIXTURE !== '1') throw new Error('For use by test/dsh-smoke.js only')

let firstLogin = false
let restored = false
let chinaKey
let showWest = false
const creates = new Set()
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init)
  const url = new URL(req.url)
  if (url.origin === 'https://sailq.ai' && url.pathname.startsWith('/api/v1/harness/')) {
    const area = url.searchParams.get('region')
    const reply = value => Response.json(value, { headers: { 'X-SailQ-Region': area } })
    if (req.headers.get('X-SailQ-Region') !== area) return new Response(null, { status: 400 })
    const body = await req.json()
    if (!body.shared || !body.allRegions) return new Response(null, { status: 400 })
    const code = 's'.repeat(43)
    if (url.pathname.endsWith('/start')) {
      if (!restored) firstLogin = true
      const deviceCode = restored ? 'u'.repeat(43) : code
      return reply({ deviceCode, verificationId: createHash('sha256').update(deviceCode).digest('hex'), expiresIn: 600 })
    }
    // Exercise a persisted, read-only authorization after restarting DSH.
    if (!firstLogin) restored = true
    const upgraded = restored && req.headers.get('authorization') === 'Bearer ' + 'u'.repeat(43)
    if (!upgraded && req.headers.get('authorization') !== 'Bearer ' + code) return new Response(null, { status: 401 })
    if (url.pathname.endsWith('/disconnect')) {
      return new Response(null, { status: 204, headers: { 'X-SailQ-Region': area } })
    }
    if (url.pathname.endsWith('/create')) {
      const id = req.headers.get('Idempotency-Key')
      if (!/^[0-9a-f]{32}$/.test(id) || area !== 'cn') return new Response(null, { status: 400 })
      if (creates.has(id)) return new Response(null, { status: 409 })
      creates.add(id)
      chinaKey = { id: 8, name: body.name, status: 1 }
      return reply({ ...chinaKey, key: 'sk-test-cn' })
    }
    if (url.pathname.endsWith('/select')) {
      if (body.id !== '8') return new Response(null, { status: 404 })
      return reply({ key: 'sk-test-' + area })
    }
    const items = area === 'cn' && firstLogin ? (chinaKey ? [chinaKey] : []) :
      [{ id: 7, name: 'Default', status: 1 }, { id: 8, name: area === 'sg' ? 'DeepSeek Harness' : area === 'cn' ? 'China node' : 'West node', status: 1 },
        { id: 9, name: 'Archived', status: 2 }]
    return reply({ status: 'approved', canCreateKeys: firstLogin || upgraded, email: 'developer@example.com', currency: area === 'cn' ? 'CNY' : 'USD',
      wallet: { availableUnits: area === 'us-west' ? 0 : 6250000 }, quotaPerCurrencyUnit: area === 'cn' ? 70000 : 500000,
      keys: body.walletOnly ? null : { total: items.length, items } })
  }
  if (url.origin === 'https://sailq.ai' && !req.headers.has('authorization')) {
    const area = url.searchParams.get('region')
    const reply = value => Response.json(value, { headers: { 'X-SailQ-Region': area } })
    if (url.pathname.endsWith('/config') && !area) {
      const items = [
        { code: 'sg', currency: 'USD', apiUrl: 'https://sg.sailq.ai/v1' },
        { code: 'cn', currency: 'CNY', apiUrl: 'https://api.sailq.cn/v1' },
      ]
      if (showWest || process.env.SAILQ_US_WEST_API_KEY || process.env.SAILQ_FIXTURE_WEST) {
        items.push({ code: 'us-west', name: '美西', currency: 'USD', apiUrl: 'https://us-west.sailq.ai/v1', allowNewWorkspaces: false })
      }
      showWest = true
      return Response.json({ harnessAllRegions: true, regions: { current: 'sg', primary: 'sg', items } },
        { headers: { 'X-SailQ-Region': 'sg' } })
    }
    if (url.pathname.endsWith('/config')) return reply({ currency: area === 'cn' ? 'CNY' : 'USD',
      quotaPerCurrencyUnit: area === 'cn' ? '70000' : '500000', regions: { current: area } })
    return reply({ models: [
      { id: 'deepseek/deepseek-v4-pro', rates: { input: 1.68, cachedInput: 0.14, output: 3.36 } },
      { id: 'tencent/hy4', maxOutputTokens: 64000, priceTiers: [
        { name: 'peak', rates: { input: 0.42, output: 1.26, cachedInput: 0.021 } },
        { name: 'off_peak', rates: { input: 0.21, output: 0.63, cachedInput: 0.01 } },
      ], priceSchedule: { activeTier: 'peak' } },
      { id: 'qwen/qwen3-coder', rates: { input: 0.2, output: 0.6 } },
      { id: 'moonshotai/kimi-k2', rates: { perRequest: 0.005 } },
    ] })
  }
  const region = { 'https://sg.sailq.ai': 'sg', 'https://api.sailq.cn': 'cn', 'https://us-west.sailq.ai': 'us-west' }[url.origin]
  if (!region || req.headers.get('authorization') !== 'Bearer sk-test-' + region) {
    return Response.json({}, { status: 401 })
  }
  if (url.pathname === '/v1/models') {
    return Response.json({ data: [
      {
        id: 'deepseek/deepseek-v4-pro', name: 'DeepSeek V4 Pro', context_window: 1000000,
        max_output_tokens: 384000,
        effort: {
          supported_levels: ['low', 'high', 'max'], can_disable: true,
          enable_parameters: { thinking: { type: 'enabled' } },
          disable_parameters: { thinking: { type: 'disabled' } },
        },
      },
      {
        id: 'tencent/hy4', name: 'Tencent HY4', input_modalities: ['text', 'image'], context_window: 1000000,
        effort: { supported_levels: ['high'], can_disable: true, disable_parameters: { reasoning_effort: 'no_think' } },
      },
      { id: 'qwen/image', output_modalities: ['image'] },
      ...(region === 'sg' ? [
        { id: 'qwen/qwen3-coder', name: 'Qwen3 Coder', context_window: 262144 },
        { id: 'moonshotai/kimi-k2', name: 'Kimi K2', context_window: 128000 },
        { id: 'deepseek/deepseek-v4-flash', name: 'DeepSeek V4 Flash', context_window: 1000000 },
        { id: 'test/very-long-name-for-a-model-that-has-an-unusually-long-id-for-layout-checks', name: 'Long model name for narrow windows' },
        { id: 'zai/glm-4.5', name: 'GLM 4.5' },
      ] : []),
    ] })
  }
  if (url.pathname !== '/v1/chat/completions') return Response.json({}, { status: 404 })
  const { model, stream, thinking, reasoning_effort, max_tokens, tools } = await req.json()
  if (tools?.length) console.error('FIXTURE', JSON.stringify({ region, model, stream, thinking, reasoning_effort, max_tokens }))
  const chunk = (delta, finish_reason = null) => 'data: ' + JSON.stringify({
    id: 'chatcmpl-fixture', object: 'chat.completion.chunk', created: 123, model,
    choices: [{ index: 0, delta, finish_reason }],
  }) + '\n\n'
  const data = chunk({ role: 'assistant', content: 'SailQ ' }) + chunk({ content: 'works' }) +
    chunk({}, 'stop') + 'data: [DONE]\n\n'
  return new Response(data, { headers: { 'content-type': 'text/event-stream' } })
}

export function apply() {}
