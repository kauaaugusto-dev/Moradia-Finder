import {
  extractPrice,
  extractRooms,
  filterOrganicResults,
  readSerpApiPayload,
  serpApiHttpError,
  serpApiNetworkError,
  validateSerpApiKey,
  type ProviderDomain,
} from './logic.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type Provider = ProviderDomain & {
  searchUrl: (city: string, price: number) => string
}

const providers: Provider[] = [
  { name: 'OLX', domain: 'olx.com.br', searchUrl: (city, price) => `https://www.olx.com.br/imoveis/aluguel/estado-sp?q=${encodeURIComponent(city)}&me=${price}` },
  { name: 'Viva Real', domain: 'vivareal.com.br', searchUrl: (city, _price) => `https://www.vivareal.com.br/aluguel/sp/${encodeURIComponent(city.toLowerCase())}/` },
  { name: 'ZAP Imóveis', domain: 'zapimoveis.com.br', searchUrl: (city, _price) => `https://www.zapimoveis.com.br/aluguel/sp+${encodeURIComponent(city.toLowerCase())}/` },
  { name: 'QuintoAndar', domain: 'quintoandar.com.br', searchUrl: (city, _price) => `https://www.quintoandar.com.br/alugar/imovel/${encodeURIComponent(city.toLowerCase())}-sp-brasil` },
  { name: 'Imovelweb', domain: 'imovelweb.com.br', searchUrl: (city, _price) => `https://www.imovelweb.com.br/imoveis-aluguel-${encodeURIComponent(city.toLowerCase())}-sp.html` },
  { name: 'Chaves na Mão', domain: 'chavesnamao.com.br', searchUrl: (city, _price) => `https://www.chavesnamao.com.br/imoveis-para-alugar/sp-${encodeURIComponent(city.toLowerCase())}/` },
  { name: 'Mercado Livre Imóveis', domain: 'imoveis.mercadolivre.com.br', searchUrl: (city, _price) => `https://imoveis.mercadolivre.com.br/aluguel/sao-paulo/${encodeURIComponent(city.toLowerCase())}/` },
]

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: corsHeaders })

  try {
    const body = await request.json()
    const cities: string[] = Array.isArray(body.cities) ? body.cities : ['Piracaia']
    const maxRent = Number(body.maxRent) || 1000
    const minRooms = Number(body.minRooms) || 1
    const keyValidation = validateSerpApiKey(Deno.env.get('SERPAPI_API_KEY'))

    if (!keyValidation.ok) {
      const error = keyValidation.reason === 'missing'
        ? 'SERPAPI_API_KEY não configurada no backend.'
        : 'SERPAPI_API_KEY contém um placeholder, não uma credencial.'
      return new Response(JSON.stringify({
        error,
        configured: false,
        properties: [],
        diagnostics: providers.map((provider) => ({
          source: provider.name,
          status: 'unavailable',
          count: 0,
          elapsedMs: 0,
          error,
          searchUrl: provider.searchUrl(cities[0], maxRent),
        })),
      }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const diagnostics: any[] = []
    const properties: any[] = []

    for (const provider of providers) {
      const started = Date.now()
      const city = cities.join(' OR ')
      const query = `site:${provider.domain} aluguel residencial "${city}" SP ${minRooms} quarto até R$ ${maxRent}`
      const url = new URL('https://serpapi.com/search.json')
      url.searchParams.set('engine', 'google')
      url.searchParams.set('q', query)
      url.searchParams.set('location', 'São Paulo, São Paulo, Brazil')
      url.searchParams.set('google_domain', 'google.com.br')
      url.searchParams.set('hl', 'pt')
      url.searchParams.set('gl', 'br')
      url.searchParams.set('num', '10')
      url.searchParams.set('api_key', keyValidation.apiKey)

      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 12000)

      try {
        const response = await fetch(url, { signal: controller.signal })
        clearTimeout(timeout)
        const httpError = serpApiHttpError(response)
        if (httpError) {
          diagnostics.push({
            source: provider.name,
            status: 'unavailable',
            httpStatus: response.status,
            count: 0,
            elapsedMs: Date.now() - started,
            error: httpError,
            searchUrl: provider.searchUrl(cities[0], maxRent),
          })
          continue
        }

        const parsed = await readSerpApiPayload(response)
        if ('error' in parsed) {
          diagnostics.push({
            source: provider.name,
            status: 'unavailable',
            httpStatus: response.status,
            count: 0,
            elapsedMs: Date.now() - started,
            error: parsed.error,
            searchUrl: provider.searchUrl(cities[0], maxRent),
          })
          continue
        }

        const data = parsed.data
        const organic = Array.isArray(data.organic_results) ? data.organic_results : []

        let count = 0
        for (const item of filterOrganicResults(organic, provider.name, providers)) {
          const link = item.link
          const title = String(item.title || 'Título não informado')
          const description = String(item.snippet || 'Não informado')
          const rent = extractPrice(`${title} ${description}`)
          if (rent !== null && rent > maxRent) continue

          properties.push({
            id: `${provider.name}-${link}`,
            title,
            type: 'Não informado',
            description,
            city: cities.find((value) => `${title} ${description}`.toLowerCase().includes(value.toLowerCase())) || cities[0],
            neighborhood: 'Não informado',
            rent,
            iptu: null,
            condo: null,
            rooms: extractRooms(`${title} ${description}`),
            bathrooms: null,
            parking: null,
            distance: 0,
            source: provider.name,
            sourceUrl: link,
            verifiedAt: new Date().toISOString(),
            image: item.thumbnail || null,
            deposit: null,
            sourceSearchUrl: provider.searchUrl(cities[0], maxRent),
          })
          count++
        }

        diagnostics.push({
          source: provider.name,
          status: 'responded',
          httpStatus: response.status,
          count,
          elapsedMs: Date.now() - started,
          error: null,
          searchUrl: provider.searchUrl(cities[0], maxRent),
        })
      } catch (error) {
        clearTimeout(timeout)
        const diagnosticError = serpApiNetworkError(error)
        diagnostics.push({
          source: provider.name,
          status: 'unavailable',
          httpStatus: null,
          count: 0,
          elapsedMs: Date.now() - started,
          error: diagnosticError,
          searchUrl: provider.searchUrl(cities[0], maxRent),
        })
      }
    }

    const seen = new Set<string>()
    const deduplicated = properties.filter((property) => {
      const key = `${property.sourceUrl.toLowerCase().replace(/[?#].*$/, '')}|${property.title.toLowerCase()}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })

    return new Response(JSON.stringify({
      configured: true,
      properties: deduplicated,
      diagnostics,
      searchedAt: new Date().toISOString(),
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (error) {
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Falha ao processar pesquisa.',
      properties: [],
      diagnostics: [],
    }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})
