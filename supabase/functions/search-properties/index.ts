const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type Provider = {
  name: string
  domain: string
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

function extractPrice(text: string): number | null {
  const match = text.match(/R\$\s*([\d.,]+)/i)
  if (!match) return null
  return Number(match[1].replace(/\./g, '').replace(',', '.'))
}

function extractRooms(text: string): number | null {
  const match = text.match(/(\d+)\s*(quarto|quartos|dormitório|dormitórios)/i)
  return match ? Number(match[1]) : null
}

function getProvider(link: string) {
  return providers.find((provider) => link.includes(provider.domain))
}

function isLikelyListingUrl(link: string, providerName: string): boolean {
  const value = link.toLower();
  if (!value || /\/(search|busca|pesquisa)(\/|\?|$)/.test(value)) return false;

  if (providerName === 'OLX') return /-[a-z0-9]+(?:\.html)?(?:\?|$)/i.test(value) || /\/d\/imoveis/i.test(value);
  if (providerName === 'Viva Real') return /\/imovel\//i.test(value);
  if (providerName === 'ZAP Imóveis') return /\/imovel\//i.test(value);
  if (providerName === 'QuintoAndar') return /\/imovel\//i.test(value);
  if (providerName === 'Imovelweb') return /\/propiedades\//i.test(value) || /\/imovel\//i.test(value);
  if (providerName === 'Chaves na Mão') return /\/imovel\//i.test(value) || /-i\d+/i.test(value);
  if (providerName === 'Mercado Livre Imóveis') return /\/MLB[-_]?/i.test(value) || /-[a-z0-9]+[-]?\d+/i.test(value);
  return false;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: corsHeaders })

  try {
    const body = await request.json()
    const cities: string[] = Array.isArray(body.cities) ? body.cities : ['Piracaia']
    const maxRent = Number(body.maxRent) || 1000
    const minRooms = Number(body.minRooms) || 1
    const apiKey = Deno.env.get('SERPAPI_API_KEY')

    if (!apiKey) {
      return new Response(JSON.stringify({
        error: 'SERPAPI_API_KEY não configurada no backend.',
        configured: false,
        properties: [],
        diagnostics: providers.map((provider) => ({
          source: provider.name,
          status: 'unavailable',
          count: 0,
          elapsedMs: 0,
          error: 'Credencial não configurada.',
          searchUrl: provider.searchUrl(cities[0], maxRent),
        })),
      }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    if (!apiKey.trim() || apiKey.trim().length < 20 || apiKey.trim().toLowerCase().includes('sua_chave')) {
      return new Response(JSON.stringify({
        error: 'SERPAPI_API_KEY não contém uma chave válida.',
        configured: false,
        properties: [],
        diagnostics: providers.map((provider) => ({
          source: provider.name,
          status: 'unavailable',
          count: 0,
          elapsedMs: 0,
          error: 'Chave SerpAPI ausente ou placeholder inválido.',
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
      url.searchParams.set('api_key', apiKey)

      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 12000)

      try {
        const response = await fetch(url, { signal: controller.signal })
        clearTimeout(timeout)
        if (!response.ok) throw new Error(`SerpAPI HTTP ${response.status}`)
        const data = await response.json()
        const organic = Array.isArray(data.organic_results) ? data.organic_results : []

        let count = 0
        for (const item of organic) {
          const link = String(item.link || '')
          if (!link || getProvider(link)?.name !== provider.name) continue
          if (!isLikelyListingUrl(link, provider.name)) continue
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
          count,
          elapsedMs: Date.now() - started,
          error: null,
          searchUrl: provider.searchUrl(cities[0], maxRent),
        })
      } catch (error) {
        clearTimeout(timeout)
        const message = error instanceof Error ? error.message : 'Falha desconhecida'
        const diagnosticError = message.includes('401')
          ? 'SerpAPI HTTP 401: chave inválida, não configurada ou sem acesso.'
          : message
        diagnostics.push({
          source: provider.name,
          status: 'unavailable',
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
