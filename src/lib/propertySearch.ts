import { supabase } from './supabase'

export type RealProperty = {
  id: string
  title: string
  type: string
  description: string
  city: string
  neighborhood: string
  rent: number | null
  iptu: number | null
  condo: number | null
  rooms: number | null
  bathrooms: number | null
  parking: number | null
  distance: number
  source: string
  sourceUrl: string
  verifiedAt: string
  image: string | null
  deposit: number | null
  sourceSearchUrl?: string
}

export type SearchDiagnostic = {
  source: string
  status: 'responded' | 'unavailable'
  httpStatus?: number | null
  count: number
  elapsedMs: number
  error: string | null
  searchUrl: string
}

export type RealSearchResult = {
  configured: boolean
  properties: RealProperty[]
  diagnostics: SearchDiagnostic[]
  searchedAt?: string
  error?: string
}

export async function searchRealProperties(input: {
  cities: string[]
  maxRent: number
  minRooms: number
  type?: string
}): Promise<RealSearchResult> {
  if (!supabase) {
    return {
      configured: false,
      properties: [],
      diagnostics: [],
      error: 'Supabase não configurado. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.',
    }
  }

  const { data, error } = await supabase.functions.invoke<RealSearchResult>('search-properties', {
    body: input,
  })

  if (error) {
    throw new Error(`Falha ao comunicar com o Supabase: ${error.message}`)
  }
  if (!data) {
    throw new Error('O serviço de pesquisa não retornou uma resposta.')
  }
  return data
}
