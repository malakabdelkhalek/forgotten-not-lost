import { describe, it, expect } from 'vitest'
import { editions, nightStats } from './nights.js'

describe('20 Nuits data', () => {
  it('has 20 editions, 2007 → 2026, each with a FR and EN theme', () => {
    expect(editions).toHaveLength(20)
    expect(editions[0].year).toBe(2007)
    expect(editions.at(-1).year).toBe(2026)
    editions.forEach((e, i) => {
      expect(e.edition).toBe(i + 1)
      expect(e.theme_fr).toBeTruthy()
      expect(e.theme_en).toBeTruthy()
      expect(e.dates_en).toMatch(/Dec/)
      expect(e.source).toMatch(/^https:\/\//)
    })
  })
  it('computes growth, record, the 2020 drop and tonight', () => {
    const s = nightStats()
    expect(s.first.participants).toBe(202)
    expect(s.record.year).toBe(2025)
    expect(s.growth).toBe(30.6)
    expect(s.drop.year).toBe(2020)
    expect(s.tonight.year).toBe(2026)
  })
})
