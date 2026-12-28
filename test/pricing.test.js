import test from 'node:test'
import assert from 'node:assert/strict'
import { publicDirectory, publicData } from '../src/catalog.js'
import { legacyRegions as regions } from '../src/regions.js'
import { priceList } from '../src/pricing.js'

const [sg, cn] = regions
const usd = { currency: 'USD', quotaPerCurrencyUnit: '500000' }
const cny = { currency: 'CNY', quotaPerCurrencyUnit: 70000, regions: { current: 'cn' } }
const models = [{ id: 'm' }]
const row = { id: 'm', rates: { input: 0.28, output: 1.12, cachedInput: 0, cacheWrite: 1.4 },
  saleFactor: 0.5, groupFactor: 2, priceComparison: { tiers: [{ currentRates: { input: 100 } }] } }

test('use actual node rates and quota scale, preserving free fields without reapplying discounts', () => {
  assert.deepEqual(priceList(sg, usd, [row], models)[0].tiers[0].rates, row.rates)
  assert.deepEqual(priceList(cn, cny, [row], models)[0].tiers[0].rates,
    { input: 2, output: 8, cachedInput: 0, cacheWrite: 10 })
  assert.deepEqual(priceList(sg, usd, [{ id: 'm', rates: { perRequest: 0.004, output: null } }], models)[0].tiers[0].rates,
    { perRequest: 0.004 })
})

test('missing, invalid, foreign, inactive or unauthorized prices are not shown', async t => {
  for (const config of [undefined, usd, { ...cny, quotaPerCurrencyUnit: 0 }, { ...cny, regions: { current: 'sg' } }]) {
    assert.deepEqual(priceList(cn, config, [row], models), [])
  }
  assert.deepEqual(priceList(cn, cny, [{ ...row, id: 'private' }, { ...row, available: false },
    { id: 'm', rates: { output: -1, input: '2' } }], models), [])
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.deepEqual(options.headers, { 'X-SailQ-Region': 'cn' })
    assert.equal(options.redirect, 'error')
    return Response.json({ ...cny, models: [row] }, { headers: { 'X-SailQ-Region': 'sg' } })
  })
  assert.equal(await publicData(cn, 'config'), undefined)
  assert.deepEqual(await publicDirectory(cn), [])
})

test('respect active gateway tiers, expire stale schedules and switch promotions at the declared timestamp', () => {
  const change = '2027-01-01T00:00:00+08:00'
  const at = Date.parse(change)
  const model = { id: 'm', priceTiers: [{ name: 'peak', rates: { input: 2 } }, { name: 'off_peak', rates: { input: 1 } }],
    priceSchedule: { activeTier: 'off_peak', nextChangeAt: change } }
  const get = now => priceList(sg, usd, [model], models, now)[0]
  assert.equal(get(at - 1).active, 1)
  assert.equal(get(at - 1).nextChange, at)
  assert.equal(get(at).active, -1)
  assert.equal(get(at).tiers.length, 2)
  model.priceChangeAt = change
  assert.equal(get(at - 1).active, 0)
  assert.equal(get(at).active, 1)
})
