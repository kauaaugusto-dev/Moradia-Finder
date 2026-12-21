import { describe, expect, it } from 'vitest'
import { searchRealProperties } from './propertySearch'

describe('searchRealProperties', () => {
  it('reports missing Supabase configuration instead of returning fake listings', async () => {
    const result = await searchRealProperties({
      cities: ['Piracaia'],
      maxRent: 1000,
      minRooms: 1,
    })
    expect(result.configured).toBe(false)
    expect(result.properties).toEqual([])
    expect(result.error).toContain('VITE_SUPABASE')
  })
})
