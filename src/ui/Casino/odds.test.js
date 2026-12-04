import { describe, it, expect } from 'vitest'
import events from '../../data/events.json'
import { oddsFor, yearDistribution, settleBet, winningBucket, insideShare, multiplierFor, BUCKETS } from './odds.js'

const future = events.filter((e) => e.fictional)
const sum = (xs) => xs.reduce((a, b) => a + b, 0)

describe('oddsFor', () => {
  it('works for every future event: probabilities sum to 1', () => {
    for (const e of future) {
      const o = oddsFor(e.id)
      expect(o).not.toBeNull()
      expect(sum(o.years.map((y) => y.p))).toBeCloseTo(1, 9)
      expect(sum(o.buckets.map((b) => b.p))).toBeCloseTo(1, 9)
      expect(o.buckets).toHaveLength(BUCKETS.length)
      expect(o.buckets.filter((b) => b.favourite)).toHaveLength(1)
    }
  })
  it('past events and unknown ids have no odds', () => {
    expect(oddsFor('e2012_crispr')).toBeNull()
    expect(oddsFor('nope')).toBeNull()
  })
  it('the predicted year is the most likely year', () => {
    for (const e of future) {
      const ys = yearDistribution(e)
      const top = ys.reduce((a, b) => (b.p > a.p ? b : a))
      expect(top.year).toBe(e.year)
    }
  })
  it('share inside the range follows the confidence', () => {
    const e = { id: 'x', fictional: true, year: 2036, year_range: [2034, 2038], confidence: 0.4 }
    const inside = yearDistribution(e).filter((y) => y.year >= 2034 && y.year <= 2038)
    expect(sum(inside.map((y) => y.p))).toBeCloseTo(insideShare(0.4), 9)   // 0.7
    expect(insideShare(0.4)).toBeCloseTo(0.7, 9)
  })
  it('more confidence → shorter odds on the favourite', () => {
    const base = { id: 'x', fictional: true, year: 2036, year_range: [2034, 2038] }
    const low = oddsFor('x', [{ ...base, confidence: 0.3 }]).buckets.find((b) => b.favourite)
    const high = oddsFor('x', [{ ...base, confidence: 0.6 }]).buckets.find((b) => b.favourite)
    expect(high.p).toBeGreaterThan(low.p)
    expect(high.multiplier).toBeLessThan(low.multiplier)
  })
  it('house edge: expected return of any bet is below the stake', () => {
    for (const e of future) for (const b of oddsFor(e.id).buckets) {
      expect(b.p * b.multiplier).toBeLessThanOrEqual(1.0000001)
      expect(b.multiplier).toBeGreaterThanOrEqual(1.1)
    }
    expect(multiplierFor(0)).toBeNull()
  })
  it('explains itself in FR and EN', () => {
    const o = oddsFor('e2036_school_textbooks_are_written')
    expect(o.explain.fr).toMatch(/2036/)
    expect(o.explain.en).toMatch(/between 2034 and 2038/)
  })
})

describe('settleBet', () => {
  it('win pays stake × multiplier, loss pays 0', () => {
    const id = 'e2036_school_textbooks_are_written'
    expect(winningBucket(id)).toBe('2032-2036')
    const o = oddsFor(id)
    const win = settleBet(id, '2032-2036', 10)
    expect(win).toMatchObject({ won: true, winningBucket: '2032-2036' })
    expect(win.payout).toBe(Math.floor(10 * o.buckets.find((b) => b.id === '2032-2036').multiplier))
    expect(settleBet(id, '2042-2046', 10)).toMatchObject({ won: false, payout: 0 })
    expect(settleBet('e2012_crispr', '2027-2031', 10)).toBeNull()
  })
})
