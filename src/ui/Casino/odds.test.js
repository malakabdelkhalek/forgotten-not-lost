import { describe, it, expect } from 'vitest'
import events from '../../data/events.json'
import { oddsFor, yearDistribution, settleBet, winningBucket, drawYear, insideShare, multiplierFor, BUCKETS, bucketsFrom } from './odds.js'
const allEvents = events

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

// Small seeded generator so the draws are reproducible.
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }

describe('settleBet', () => {
  const id = 'e2036_school_textbooks_are_written'
  it('win pays stake × multiplier, loss pays 0, past events have no bet', () => {
    expect(winningBucket(id)).toBe('2032-2036')
    const o = oddsFor(id)
    const always2035 = () => 0.5   // lands inside the 2034–2038 band
    const win = settleBet(id, winningBucket(id, events, drawYear(events.find((e) => e.id === id), always2035)), 10, events, always2035)
    expect(win.won).toBe(true)
    expect(win.payout).toBe(Math.floor(10 * o.buckets.find((b) => b.id === win.winningBucket).multiplier))
    const lose = settleBet(id, '2027-2031', 10, events, always2035)
    expect(lose).toMatchObject({ won: false, payout: 0 })
    expect(settleBet('e2012_crispr', '2027-2031', 10)).toBeNull()
  })
  it('the favourite does not always win: outcomes follow the odds', () => {
    const rng = seeded(42)
    const o = oddsFor(id)
    const fav = o.buckets.find((b) => b.favourite)
    const N = 20000
    const wins = Object.fromEntries(o.buckets.map((b) => [b.id, 0]))
    for (let i = 0; i < N; i++) wins[settleBet(id, fav.id, 1, events, rng).winningBucket]++
    for (const b of o.buckets) expect(wins[b.id] / N).toBeCloseTo(b.p, 1)   // within ±0.05
    expect(wins[fav.id]).toBeLessThan(N)                                     // the favourite loses sometimes
  })
  it('every bet loses chips on average (house edge), even on the favourite', () => {
    const rng = seeded(7)
    for (const b of oddsFor(id).buckets) {
      let back = 0
      for (let i = 0; i < 20000; i++) back += settleBet(id, b.id, 10, events, rng).payout
      expect(back / 20000).toBeLessThan(10)
    }
  })
  it('drawYear stays in 2027–2046 and reports the resolved year', () => {
    const rng = seeded(1)
    for (const e of future) for (let i = 0; i < 50; i++) {
      const y = drawYear(e, rng)
      expect(y).toBeGreaterThanOrEqual(2027)
      expect(y).toBeLessThanOrEqual(2046)
    }
    expect(settleBet(id, '2032-2036', 1, events, () => 0.5).resolvedYear).toBeTypeOf('number')
  })
})

describe('WP24: bets are always in your future', () => {
  it('splits the years left into periods that start after now', () => {
    expect(bucketsFrom(2027)).toEqual([[2027, 2031], [2032, 2036], [2037, 2041], [2042, 2046]])
    expect(bucketsFrom(2036)).toEqual([[2036, 2037], [2038, 2040], [2041, 2043], [2044, 2046]])
    expect(bucketsFrom(2045)).toEqual([[2045, 2045], [2046, 2046]])
    expect(bucketsFrom(2047)).toEqual([])
  })
  it('never offers or draws a year that is already past', () => {
    const fut = allEvents.filter((e) => e.fictional)
    for (const now of [2026, 2030, 2035, 2040, 2044]) {
      for (const e of fut) {
        const o = oddsFor(e.id, allEvents, now)
        expect(o.buckets.every((b) => b.from > now)).toBe(true)
        expect(o.buckets.reduce((a, b) => a + b.p, 0)).toBeCloseTo(1, 6)
        for (const r of [0, 0.3, 0.7, 0.999]) expect(drawYear(e, () => r, now)).toBeGreaterThan(now)
        const s = settleBet(e.id, o.buckets[0].id, 10, allEvents, () => 0.5, now)
        expect(s.resolvedYear).toBeGreaterThan(now)
      }
    }
  })
  it('has nothing to bet on in the last room', () => {
    const e = allEvents.find((x) => x.fictional)
    expect(oddsFor(e.id, allEvents, 2046)).toBeNull()
  })
})
