// Only the public SailQ directory can supply a destination for a workspace key.
// Region codes also form credential names, so their mapping must be one-to-one.
export function reference(code) {
  if (typeof code !== 'string' || !/^[a-z][a-z0-9-]{1,23}$/.test(code) || code.endsWith('-')) {
    throw new Error('INVALID_REGION')
  }
  return 'SAILQ_' + code.toUpperCase().replaceAll('-', '_') + '_API_KEY'
}

function region({ code, name, currency, apiUrl }) {
  const ref = reference(code)
  if (typeof apiUrl !== 'string' || !/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+sailq\.(?:ai|cn)\/v1\/?$/.test(apiUrl) ||
      typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) throw new Error('INVALID_REGION')
  const host = new URL(apiUrl).hostname
  const label = typeof name === 'string' && name.trim() ? name.trim().slice(0, 48) :
    code === 'sg' ? 'Singapore' : code === 'cn' ? '中国' : code.toUpperCase()
  return { code, provider: 'sailq-' + code, ref, name: 'SailQ · ' + label, label, host, currency, baseURL: 'https://' + host + '/v1' }
}

// Cold start without a directory and compatibility with v0.2–0.5 grants only.
export const legacyRegions = [
  region({ code: 'sg', currency: 'USD', apiUrl: 'https://sg.sailq.ai/v1' }),
  region({ code: 'cn', currency: 'CNY', apiUrl: 'https://api.sailq.cn/v1' }),
]
export const legacyScope = node => legacyRegions.some(item => item.code === node.code)

export async function discoverRegions(signal) {
  const response = await fetch('https://sailq.ai/api/v1/config', {
    redirect: 'error', credentials: 'omit', signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
  })
  if (!response.ok) throw new Error('DIRECTORY_UNAVAILABLE')
  const config = await response.json()
  const { current, items } = config?.regions ?? {}
  if (!Array.isArray(items) || !items.length || items.length > 16 ||
      response.headers.get('X-SailQ-Region') !== current) throw new Error('INVALID_DIRECTORY')
  // allowNewWorkspaces controls enrollment only. Existing workspaces may
  // still have access, checked separately by /harness/account for each node.
  const regions = items.map(region)
  const codes = new Set(regions.map(node => node.code))
  if (!codes.has(current) || codes.size !== items.length || new Set(regions.map(node => node.host)).size !== items.length) {
    throw new Error('INVALID_DIRECTORY')
  }
  return { regions, allRegions: config.harnessAllRegions === true }
}
