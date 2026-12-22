import { describe, expect, it } from 'vitest'
import { searchRealProperties } from './propertySearch'

describe('searchRealProperties', () => {
  it('never returns fake listings when the live search fails', async () => {
    const result = await searchRealProperties({
      cities: ['Piracaia'],
      maxRent: 1000,
      minRooms: 1,
    })
    expect(result.properties).toEqual([])
    expect(Array.isArray(result.diagnostics)).toBe(true)
  })
})
