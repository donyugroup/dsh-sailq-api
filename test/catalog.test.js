import test from 'node:test'
import assert from 'node:assert/strict'
import { chatModels, fetchCatalog, normalizeKey, profile } from '../src/catalog.js'
import { legacyRegions as regions } from '../src/regions.js'

test('use exact authorized chat IDs, restrict input types and ignore unrelated fields', () => {
  const body = { data: [
    null, {}, { id: ' ' }, { id: 'off', available: false },
    { id: 'image', output_modalities: ['image'], supported_endpoint_types: ['image-generation', 'openai'] },
    { id: 'embed', supported_endpoint_types: ['embedding'] },
    { id: 'voice', input_modalities: ['audio'] },
    { id: 'A/B', supported_endpoint_types: ['openai'], context_window: 123456,
      input_modalities: ['text', 'audio', 'image'], baseURL: 'https://invalid.example/', headers: { forbidden: true } },
    { id: 'A/B', name: 'duplicate' }, { id: 'private-only' },
  ] }
  const models = chatModels(body, [
    { id: 'public-only', name: 'Public only' },
    { id: 'A/B', context: 55, name: 'Model B', maxOutputTokens: 4096, inputModalities: ['text'] },
  ])
  assert.deepEqual(models, [
    { id: 'A/B', name: 'Model B', input: ['text', 'image'], contextWindow: 123456, maxTokens: 4096 },
    { id: 'private-only', name: 'private-only', input: ['text'] },
  ])
  assert.equal(profile(regions[0], models).compat.maxTokensField, 'max_tokens')
  assert.equal(profile(regions[0], models).defaultMaxTokens, 8192)
})

test('only offer reasoning controls backed by a supported wire format', () => {
  const [deepseek, hy, unsupported, unknown] = chatModels({ data: [
    { id: 'deepseek', effort: {
      supported_levels: ['high', 'max', 'turbo'], can_disable: true,
      enable_parameters: { thinking: { type: 'enabled' } },
      disable_parameters: { thinking: { type: 'disabled' } },
    } },
    { id: 'hy', effort: {
      supported_levels: ['high'], can_disable: true, disable_parameters: { reasoning_effort: 'no_think' },
    } },
    { id: 'other', effort: { supported_levels: ['high'], enable_parameters: { unknown: true } } },
    { id: 'missing' },
  ] })
  assert.deepEqual(deepseek.reasoningEfforts, { off: null, high: 'high', max: 'max' })
  assert.equal(deepseek.compat.thinkingFormat, 'deepseek')
  assert.deepEqual(hy.reasoningEfforts, { off: 'no_think', high: 'high' })
  assert.equal(unsupported.reasoningEfforts, undefined)
  assert.equal(unknown.reasoningEfforts, undefined)
})

test('never send a workspace credential to the public catalog or another region', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([url, options.headers?.Authorization, options.redirect])
    if (url.includes('/api/v1/')) return Response.json({ models: [{ id: 'm', context: 1000000 }] }, { headers: { 'X-SailQ-Region': 'cn' } })
    return Response.json({ data: [{ id: 'm' }] })
  })
  const [model] = await fetchCatalog(regions[1], ' sk-example ')
  assert.equal(model.contextWindow, 1000000)
  assert.deepEqual(calls, [
    ['https://sailq.ai/api/v1/models?region=cn', undefined, 'error'],
    ['https://api.sailq.cn/v1/models', 'Bearer sk-example', 'error'],
  ])
})

test('allow catalog outages, reject errors without echoing key, response or parse details', async t => {
  const key = 'sk-test-value'
  let result
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.includes('/api/v1/')) throw new Error('unavailable')
    return result()
  })
  result = () => Response.json({ data: [{ id: 'm' }] })
  assert.equal((await fetchCatalog(regions[0], key))[0].id, 'm')
  for (const invalid of ['', 'Bearer value', 'a\r\nb', '密钥']) assert.throws(() => normalizeKey(invalid), /INVALID_KEY/)
  for (const [response, message] of [
    [() => new Response(key, { status: 401 }), 'HTTP_401'],
    [() => Response.json({ error: key, data: [] }), 'INVALID_RESPONSE'],
    [() => new Response(key), 'INVALID_RESPONSE'],
    [() => { throw new Error(key) }, 'NETWORK'],
  ]) {
    result = response
    await assert.rejects(fetchCatalog(regions[0], key), { message })
  }
})
