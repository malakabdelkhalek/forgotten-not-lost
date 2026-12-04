import { describe, it, expect } from 'vitest'
import events from '../../data/events.json'
import { offerFor } from './Casino.jsx'
import { rewardFor, START_CHIPS, PER_EXHIBIT } from './chips.js'

const futureId = events.find((e) => e.fictional).id

describe('offerFor (BetModal ← odds)', () => {
  it('maps the 4 periods with probabilities summing to 1, labels with payout, one favourite', () => {
    const o = offerFor(futureId, 'fr')
    expect(o.choices).toHaveLength(4)
    expect(o.choices.reduce((a, c) => a + c.probability, 0)).toBeCloseTo(1, 9)
    expect(o.choices.filter((c) => c.label_fr.includes('★'))).toHaveLength(1)
    expect(o.choices[0].label_fr).toMatch(/^2027–2031 · ×/)
    expect(o.wagerRules).toMatchObject({ min: 5, step: 5 })
    expect(o.explain).toMatch(/pipeline/)
  })
  it('no bet on real past events', () => {
    expect(offerFor('e2012_crispr')).toBeNull()
  })
})

describe('chip rewards', () => {
  it('starting purse once, +10 per new past exhibit, nothing for repeats or future ones', () => {
    let s = { start: false, seen: [] }
    let r = rewardFor(s, null, false); expect(r.gain).toBe(START_CHIPS); s = r.next
    r = rewardFor(s, 'e2012_crispr', true); expect(r.gain).toBe(PER_EXHIBIT); s = r.next
    r = rewardFor(s, 'e2012_crispr', true); expect(r.gain).toBe(0)
    r = rewardFor(s, futureId, false); expect(r.gain).toBe(0)
  })
})
