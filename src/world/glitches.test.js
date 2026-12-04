import { describe, it, expect } from 'vitest'
import GLITCHES from '../data/glitches.json'
import events from '../data/events.json'
import { isUpsideDown, shownNextYear, shownEventYear, sandFlowsUp } from './glitches.js'

describe('Bug dans la matrice anomalies', () => {
  it('every anomaly points at a real room / event and has a note', () => {
    const ids = new Set(events.map((e) => e.id))
    const years = new Set(events.map((e) => e.year))
    for (const g of GLITCHES) {
      expect(years.has(g.year)).toBe(true)
      if (g.eventId) {
        expect(ids.has(g.eventId)).toBe(true)
        expect(events.find((e) => e.id === g.eventId).year).toBe(g.year)
      }
      expect(g.note.length).toBeGreaterThan(20)
    }
  })
  it('each anomaly shows only where it belongs', () => {
    expect(isUpsideDown('e2008_seed_vault')).toBe(true)
    expect(isUpsideDown('e2012_crispr')).toBe(false)
    expect(shownNextYear(2012, 2013)).toBe(2012)
    expect(shownNextYear(2011, 2012)).toBe(2012)
    expect(shownEventYear(events.find((e) => e.id === 'e2019_ervebo'))).toBe(2091)
    expect(shownEventYear(events.find((e) => e.id === 'e2020_covid19'))).toBe(2020)
    expect(sandFlowsUp(2020)).toBe(true)
    expect(sandFlowsUp(2021)).toBe(false)
  })
})
