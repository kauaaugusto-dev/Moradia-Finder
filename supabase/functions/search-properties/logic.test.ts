import { describe, expect, it } from 'vitest'
import {
  extractPrice,
  extractRooms,
  filterOrganicResults,
  getProvider,
  isLikelyListingUrl,
  readSerpApiPayload,
  serpApiHttpError,
  serpApiNetworkError,
  validateSerpApiKey,
} from './logic'

const providers = [
  { name: 'OLX', domain: 'olx.com.br' },
  { name: 'Viva Real', domain: 'vivareal.com.br' },
]

describe('SerpAPI key validation', () => {
  it('accepts a configured value without imposing a format or minimum length', () => {
    expect(validateSerpApiKey('x')).toEqual({ ok: true, apiKey: 'x' })
  })

  it('trims whitespace and matching wrapping quotes', () => {
    expect(validateSerpApiKey('  "credential-value"  ')).toEqual({
      ok: true,
      apiKey: 'credential-value',
    })
  })

  it('rejects missing and whitespace-only values', () => {
    expect(validateSerpApiKey(undefined)).toEqual({ ok: false, reason: 'missing' })
    expect(validateSerpApiKey('   ')).toEqual({ ok: false, reason: 'missing' })
  })

  it('rejects documented placeholders, including quoted values', () => {
    expect(validateSerpApiKey('chave_serpapi')).toEqual({ ok: false, reason: 'placeholder' })
    expect(validateSerpApiKey("'sua_chave'")).toEqual({ ok: false, reason: 'placeholder' })
  })
})

describe('SerpAPI response handling', () => {
  it('distinguishes unauthorized, forbidden, and rate-limited responses', () => {
    expect(serpApiHttpError(new Response(null, { status: 401 }))).toBe('SerpAPI HTTP 401: credencial inválida.')
    expect(serpApiHttpError(new Response(null, { status: 403 }))).toBe('SerpAPI HTTP 403: acesso não autorizado ou restrição.')
    expect(serpApiHttpError(new Response(null, { status: 429 }))).toBe('SerpAPI HTTP 429: limite de requisições atingido.')
    expect(serpApiHttpError(new Response(null, { status: 200 }))).toBeNull()
  })

  it('distinguishes valid, malformed JSON, and invalid payloads', async () => {
    await expect(readSerpApiPayload(new Response('{"organic_results":[]}'))).resolves.toEqual({
      data: { organic_results: [] },
    })
    await expect(readSerpApiPayload(new Response('not-json'))).resolves.toEqual({
      error: 'Resposta inválida da SerpAPI: JSON malformado.',
    })
    await expect(readSerpApiPayload(new Response('[]'))).resolves.toEqual({
      error: 'Resposta inválida da SerpAPI.',
    })
    await expect(readSerpApiPayload(new Response('{"organic_results":"invalid"}'))).resolves.toEqual({
      error: 'Resposta inválida da SerpAPI.',
    })
  })

  it('distinguishes timeouts from other network failures without echoing errors', () => {
    const timeout = new Error('Abort')
    timeout.name = 'AbortError'
    expect(serpApiNetworkError(timeout)).toBe('Tempo limite excedido ao consultar a SerpAPI.')
    expect(serpApiNetworkError(new TypeError('fetch failed'))).toBe('Falha de rede ao consultar a SerpAPI.')
  })
})

describe('listing link filtering', () => {
  it('accepts an individual listing URL on the configured provider domain', () => {
    const link = 'https://www.olx.com.br/imoveis/casa-em-piracaia-abcd123.html'
    expect(getProvider(link, providers)?.name).toBe('OLX')
    expect(isLikelyListingUrl(link, 'OLX', providers)).toBe(true)
  })

  it('rejects missing, non-string, malformed, unsafe, search, and deceptive-host links', () => {
    for (const link of [undefined, null, 42, '', 'not a url', 'javascript:alert(1)']) {
      expect(getProvider(link, providers)).toBeUndefined()
      expect(isLikelyListingUrl(link, 'OLX', providers)).toBe(false)
    }

    expect(isLikelyListingUrl('https://olx.com.br/search?q=piracaia', 'OLX', providers)).toBe(false)
    expect(isLikelyListingUrl('https://olx.com.br.attacker.test/item-123', 'OLX', providers)).toBe(false)
  })

  it('keeps only individual listings for the expected source', () => {
    const results = filterOrganicResults([
      { link: 'https://www.olx.com.br/imoveis/casa-piracaia-abcd123.html', title: 'Casa' },
      { link: 'https://www.olx.com.br/search?q=casa', title: 'Busca' },
      { link: 'https://www.vivareal.com.br/imovel/casa-123/', title: 'Other provider' },
      { title: 'Missing link' },
      null,
    ], 'OLX', providers)

    expect(results).toHaveLength(1)
    expect(results[0].title).toBe('Casa')
  })
})

describe('property detail extraction', () => {
  it('extracts Brazilian rent and room counts', () => {
    expect(extractPrice('Aluguel R$ 1.000,00')).toBe(1000)
    expect(extractRooms('Casa com 2 quartos')).toBe(2)
    expect(extractPrice('Preço não informado')).toBeNull()
    expect(extractRooms('Sem quartos informados')).toBeNull()
  })
})
