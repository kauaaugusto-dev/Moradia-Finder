export type ProviderDomain = {
  name: string
  domain: string
}

export type OrganicSearchResult = Record<string, unknown> & {
  link: string
}

export type SerpApiKeyValidation =
  | { ok: true; apiKey: string }
  | { ok: false; reason: 'missing' | 'placeholder' }

const placeholderValues = new Set([
  'chave_serpapi',
  'sua_chave',
  'sua_chave_serpapi',
  'your_api_key',
  'your_serpapi_api_key',
  'placeholder',
  'replace_me',
])

export function validateSerpApiKey(value: string | undefined | null): SerpApiKeyValidation {
  let apiKey = value?.trim() ?? ''

  if (
    apiKey.length >= 2 &&
    ((apiKey.startsWith('"') && apiKey.endsWith('"')) ||
      (apiKey.startsWith("'") && apiKey.endsWith("'")))
  ) {
    apiKey = apiKey.slice(1, -1).trim()
  }

  if (!apiKey) return { ok: false, reason: 'missing' }

  const placeholder = apiKey.toLowerCase().replace(/[\s-]+/g, '_')
  if (placeholderValues.has(placeholder)) return { ok: false, reason: 'placeholder' }

  return { ok: true, apiKey }
}

export function serpApiHttpError(response: Pick<Response, 'ok' | 'status'>): string | null {
  if (response.ok) return null
  if (response.status === 401) return 'SerpAPI HTTP 401: credencial inválida.'
  if (response.status === 403) return 'SerpAPI HTTP 403: acesso não autorizado ou restrição.'
  if (response.status === 429) return 'SerpAPI HTTP 429: limite de requisições atingido.'
  return `SerpAPI HTTP ${response.status}: solicitação rejeitada.`
}

export function isSerpApiPayload(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function readSerpApiPayload(
  response: Pick<Response, 'json'>,
): Promise<{ data: Record<string, unknown> } | { error: string }> {
  let data: unknown
  try {
    data = await response.json()
  } catch {
    return { error: 'Resposta inválida da SerpAPI: JSON malformado.' }
  }

  if (
    !isSerpApiPayload(data) ||
    'error' in data ||
    (data.organic_results !== undefined && !Array.isArray(data.organic_results))
  ) {
    return { error: 'Resposta inválida da SerpAPI.' }
  }

  return { data }
}

export function serpApiNetworkError(error: unknown): string {
  return error instanceof Error && error.name === 'AbortError'
    ? 'Tempo limite excedido ao consultar a SerpAPI.'
    : 'Falha de rede ao consultar a SerpAPI.'
}

export function getProvider(
  link: unknown,
  providers: readonly ProviderDomain[],
): ProviderDomain | undefined {
  if (typeof link !== 'string' || !link.trim()) return undefined

  let hostname: string
  try {
    const url = new URL(link.trim())
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    hostname = url.hostname.toLowerCase()
  } catch {
    return undefined
  }

  return providers.find(({ domain }) => {
    const normalizedDomain = domain.toLowerCase()
    return hostname === normalizedDomain || hostname.endsWith(`.${normalizedDomain}`)
  })
}

export function isLikelyListingUrl(
  link: unknown,
  providerName: string,
  providers: readonly ProviderDomain[],
): link is string {
  const provider = getProvider(link, providers)
  if (!provider || provider.name !== providerName || typeof link !== 'string') return false

  const url = new URL(link.trim())
  const value = `${url.pathname}${url.search}`.toLowerCase()
  if (!value || /\/(search|busca|pesquisa)(\/|\?|$)/.test(value)) return false

  if (providerName === 'OLX') return /-[a-z0-9]+(?:\.html)?(?:\?|$)/i.test(value) || /\/d\/imoveis/i.test(value)
  if (providerName === 'Viva Real') return /\/imovel\//i.test(value)
  if (providerName === 'ZAP Imóveis') return /\/imovel\//i.test(value)
  if (providerName === 'QuintoAndar') return /\/imovel\//i.test(value)
  if (providerName === 'Imovelweb') return /\/propiedades\//i.test(value) || /\/imovel\//i.test(value)
  if (providerName === 'Chaves na Mão') return /\/imovel\//i.test(value) || /-i\d+/i.test(value)
  if (providerName === 'Mercado Livre Imóveis') return /\/MLB[-_]?/i.test(value) || /-[a-z0-9]+[-]?\d+/i.test(value)
  return false
}

export function filterOrganicResults(
  results: unknown,
  providerName: string,
  providers: readonly ProviderDomain[],
): OrganicSearchResult[] {
  if (!Array.isArray(results)) return []

  return results.filter((item): item is OrganicSearchResult => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return false
    const record = item as Record<string, unknown>
    return isLikelyListingUrl(record.link, providerName, providers)
  })
}

export function extractPrice(text: string): number | null {
  const match = text.match(/R\$\s*([\d.,]+)/i)
  if (!match) return null
  return Number(match[1].replace(/\./g, '').replace(',', '.'))
}

export function extractRooms(text: string): number | null {
  const match = text.match(/(\d+)\s*(quarto|quartos|dormitório|dormitórios)/i)
  return match ? Number(match[1]) : null
}
