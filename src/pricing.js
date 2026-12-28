// Public rates already include the gateway's sales and group factors. Match the
// console's billing conversion, without using supplier comparisons or list prices.
const quotaPerUSD = 500_000
const fields = ['input', 'output', 'cachedInput', 'cacheWrite', 'cacheWrite1h', 'perRequest']

export function priceList(region, config, directory, models, now = Date.now()) {
  const currency = region.currency
  const quota = config?.quotaPerCurrencyUnit
  const units = typeof quota === 'string' && /^\d+$/.test(quota) ? Number(quota) : quota
  if (config?.currency !== currency || !Number.isSafeInteger(units) || units <= 0 ||
      (config.regions && config.regions.current !== region.code)) return []
  const allowed = new Set(models.map(model => model.id))
  const prices = []
  for (const model of directory) {
    if (!allowed.has(model?.id) || model.available === false) continue
    const source = Array.isArray(model.priceTiers) && model.priceTiers.length ? model.priceTiers : [model]
    const tiers = source.map(tier => {
      const rates = {}
      for (const key of fields) {
        const value = tier?.rates?.[key]
        if (!Number.isFinite(value) || value < 0) continue
        const amount = value * quotaPerUSD / units
        if (Number.isFinite(amount)) rates[key] = amount
      }
      return { name: typeof tier?.name === 'string' && tier !== model ? tier.name : '', rates }
    })
    if (tiers.some(tier => !Object.keys(tier.rates).length)) continue
    const schedule = model.priceSchedule
    const change = Date.parse(model.priceChangeAt || schedule?.nextChangeAt)
    let active = tiers.length === 1 ? 0 : tiers.findIndex(tier => tier.name === schedule?.activeTier)
    if (model.priceChangeAt && tiers.length === 2 && Number.isFinite(change)) {
      active = now >= change ? 1 : 0
    } else if (tiers.length > 1 && change <= now) {
      // An expired snapshot must never present a past peak price as current.
      active = -1
    }
    prices.push({ id: model.id, tiers, active, nextChange: change > now ? change : undefined })
  }
  return prices
}
