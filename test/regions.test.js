import assert from 'node:assert/strict'
import test from 'node:test'
import { discoverRegions } from '../src/regions.js'

const node = { code: 'us-west', currency: 'USD', apiUrl: 'https://us-west.sailq.ai/v1' }

test('only a validated, credential-free SailQ directory supplies destinations', async t => {
  let current = node.code
  let items = [node]
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://sailq.ai/api/v1/config')
    assert.equal(options.credentials, 'omit')
    assert.equal(options.redirect, 'error')
    assert.equal(options.headers, undefined)
    return Response.json({ regions: { current, items } }, { headers: { 'X-SailQ-Region': node.code } })
  })
  const discover = () => discoverRegions(new AbortController().signal)
  const loaded = await discover()
  assert.equal(loaded.regions[0].ref, 'SAILQ_US_WEST_API_KEY')
  assert.equal(loaded.allRegions, false)
  for (const apiUrl of ['http://us-west.sailq.ai/v1', 'https://user@us-west.sailq.ai/v1',
    'https://sg.sailq.ai.example.org/v1', 'https://evilsailq.cn/v1', 'https://us-west.sailq.ai/v1#fragment',
    'https://us-west.sailq.ai/v1?region=cn', 'https://us-west.sailq.ai:8443/v1', 'https://127.0.0.1/v1']) {
    items = [{ ...node, apiUrl }]
    await assert.rejects(discover(), /INVALID_REGION/)
  }
  for (items of [[], [node, node], [node, { ...node, code: 'us-east' }],
    [node, { ...node, code: 'us_west', apiUrl: 'https://test.sailq.cn/v1' }], Array(17).fill(node)]) {
    await assert.rejects(discover(), /INVALID_/)
  }
  items = [node]
  current = 'sg'
  await assert.rejects(discover(), /INVALID_DIRECTORY/)
})
