import { supabase } from './supabase'

export type StoredPropertyInput = {
  userId: string
  title: string
  city: string
  neighborhood: string
  type: string
  description: string
  source: string
  sourceUrl: string
  rent: number | null
  iptu: number | null
  condo: number | null
  deposit: number | null
  rooms: number | null
  bathrooms: number | null
  parking: number | null
  verifiedAt: string
}

export async function savePropertyToSupabase(property: StoredPropertyInput) {
  if (!supabase) return { error: 'Supabase não configurado.' }

  const { data, error } = await supabase
    .from('properties')
    .insert({
      user_id: property.userId,
      title: property.title,
      type: property.type,
      description: property.description,
      city: property.city,
      neighborhood: property.neighborhood,
      rooms: property.rooms,
      bathrooms: property.bathrooms,
      parking: property.parking,
      source: property.source,
      source_url: property.sourceUrl,
      verified_at: new Date().toISOString(),
    })
    .select('id')
    .single()

  if (error || !data) return { error: error?.message ?? 'Não foi possível salvar o imóvel.' }

  const { error: priceError } = await supabase.from('property_prices').insert({
    property_id: data.id,
    rent: property.rent,
    iptu: property.iptu,
    iptu_period: 'monthly',
    condo: property.condo,
    deposit: property.deposit,
  })

  return { error: priceError?.message ?? null }
}

export async function saveFavoriteToSupabase(userId: string, propertyId: number, isFavorite: boolean) {
  if (!supabase) return
  if (isFavorite) {
    await supabase.from('saved_properties').upsert({
      user_id: userId,
      property_id: propertyId,
      status: 'favorite',
    })
  } else {
    await supabase
      .from('saved_properties')
      .delete()
      .eq('user_id', userId)
      .eq('property_id', propertyId)
  }
}

export async function saveExportHistoryToSupabase(input: {
  userId: string
  fileName: string
  format: string
  propertyCount: number
  modelName: string
  filters: Record<string, string>
  fields: string[]
}) {
  if (!supabase) return
  await supabase.from('export_history').insert({
    user_id: input.userId,
    file_name: input.fileName,
    format: input.format,
    property_count: input.propertyCount,
    model_name: input.modelName,
    filters: input.filters,
    fields: input.fields,
  })
}

export async function saveSearchToSupabase(input: {
  userId: string
  filters: Record<string, unknown>
}) {
  if (!supabase) return
  await supabase.from('searches').insert({
    user_id: input.userId,
    filters: input.filters,
  })
}
