const levels = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max']

// Only advertise controls pi-ai can translate to this model's wire protocol.
function reasoning(effort) {
  if (!effort) return {}
  const enable = effort.enable_parameters
  const disable = effort.disable_parameters
  const offered = levels.filter(level =>
    Array.isArray(effort.supported_levels) && effort.supported_levels.includes(level))
  const map = Object.fromEntries(offered.map(level => [level, level]))

  if (enable?.thinking?.type === 'enabled' && disable?.thinking?.type === 'disabled') {
    if (!offered.length) return {}
    if (effort.can_disable) map.off = null
    return {
      reasoningEfforts: map,
      compat: { thinkingFormat: 'deepseek', requiresReasoningContentOnAssistantMessages: true },
    }
  }
  if (enable || !offered.length) return {}
  const off = disable?.reasoning_effort
  if (effort.can_disable && typeof off === 'string' && off) map.off = off
  return { reasoningEfforts: map, compat: { thinkingFormat: 'openai', supportsReasoningEffort: true } }
}

function positive(...values) {
  return values.find(value => Number.isSafeInteger(value) && value > 0)
}

export function chatModels(body, directory = []) {
  if (!Array.isArray(body?.data) || body.success === false || body.error) throw new Error('INVALID_RESPONSE')
  const metadata = new Map(directory.filter(m => m?.available !== false).map(m => [m?.id, m]))
  const models = new Map()
  for (const row of body.data) {
    const id = row?.id
    if (typeof id !== 'string' || !id.trim() || models.has(id) || row.available === false) continue
    const extra = metadata.get(id)
    const label = [row.name, extra?.name].find(value => typeof value === 'string' && value.trim())
    const endpoints = row.supported_endpoint_types
    const input = row.input_modalities ?? extra?.inputModalities
    const output = row.output_modalities ?? extra?.outputModalities
    if (Array.isArray(endpoints) && endpoints.length && !endpoints.includes('openai')) continue
    if (Array.isArray(input) && input.length && !input.includes('text')) continue
    if (Array.isArray(output) && output.length && !output.includes('text')) continue
    const contextWindow = positive(row.context_window, row.context_length, row.contextWindow, extra?.context)
    const maxTokens = positive(row.max_output_tokens, row.max_tokens, row.maxOutputTokens, extra?.maxOutputTokens)
    models.set(id, {
      id,
      name: label || id,
      input: Array.isArray(input) && input.includes('image') ? ['text', 'image'] : ['text'],
      ...(contextWindow && { contextWindow }),
      ...(maxTokens && { maxTokens }),
      ...reasoning(row.effort),
    })
  }
  return [...models.values()]
}

export function profile(region, models) {
  return {
    displayName: region.name,
    baseURL: region.baseURL,
    apiKeyEnv: region.ref,
    api: 'openai-completions',
    // DSH otherwise requests up to 128k tokens even when the limit is unknown.
    defaultMaxTokens: 8192,
    defaultContextWindow: 32768,
    compat: {
      maxTokensField: 'max_tokens',
      supportsStore: false,
      supportsDeveloperRole: false,
      supportsStrictMode: false,
    },
    models,
  }
}

export function normalizeKey(key) {
  const trimmed = typeof key === 'string' ? key.trim() : ''
  if (!/^[\x21-\x7e]+$/.test(trimmed)) throw new Error('INVALID_KEY')
  return trimmed
}

// The public directory only fills in missing metadata for authenticated IDs.
// A slow or unavailable directory must not prevent a connection.
export async function publicData(region, endpoint, signal, timeoutMs = 10_000) {
  const timeout = AbortSignal.timeout(timeoutMs)
  try {
    const response = await fetch('https://sailq.ai/api/v1/' + endpoint + '?region=' + region.code, {
      redirect: 'error',
      headers: { 'X-SailQ-Region': region.code },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    if (!response.ok || response.headers.get('X-SailQ-Region') !== region.code) return
    return await response.json()
  } catch {
    return undefined
  }
}

export async function publicDirectory(region, signal, timeoutMs) {
  const body = await publicData(region, 'models', signal, timeoutMs)
  return Array.isArray(body?.models) ? body.models : []
}

export async function fetchCatalog(region, key, signal, readDirectory = publicDirectory) {
  const apiKey = normalizeKey(key)
  const timeout = AbortSignal.timeout(12_000)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  const directory = readDirectory(region, combined, 3000)
  let response
  try {
    response = await fetch(region.baseURL + '/models', {
      headers: { Authorization: 'Bearer ' + apiKey, Accept: 'application/json' },
      redirect: 'error',
      signal: combined,
    })
  } catch {
    throw new Error(timeout.aborted ? 'TIMEOUT' : 'NETWORK')
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {})
    throw new Error('HTTP_' + response.status)
  }
  // Never propagate an upstream error body or JSON parse error containing request data.
  const body = await response.json().catch(() => { throw new Error('INVALID_RESPONSE') })
  return chatModels(body, await directory)
}
