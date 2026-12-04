import { describe, it, expect } from 'vitest'
import events from '../../data/events.json'
import edges from '../../data/edges.json'
import { pyRound, quartiles, explain, checks, auditAll, realLinks, displayedResult } from './detective.js'

describe('same maths as the Python pipeline', () => {
  it('round half to even, exclusive quartiles', () => {
    expect(pyRound(2030.5)).toBe(2030)
    expect(pyRound(2031.5)).toBe(2032)
    expect(pyRound(2033.4)).toBe(2033)
    expect(quartiles([2, 5, 10, 11])).toEqual([2.75, 7.5, 10.75])   // statistics.quantiles([2,5,10,11], n=4)
  })
  it('re-computes the year and range of every pipeline-made memory', () => {
    const hand = new Set(['e2031_offline_assistant'])   // written by hand in WP7, not by the pipeline
    for (const e of events.filter((x) => x.fictional && !hand.has(x.id))) {
      const x = explain(e.id)
      expect([e.id, x.rule.year, x.rule.range]).toEqual([e.id, e.year, e.year_range])
    }
  })
  it('only real past links feed the rule', () => {
    expect(realLinks().every((l) => l.from.year <= 2026 && l.to.year <= 2026 && l.gap > 0)).toBe(true)
  })
})

describe('controls', () => {
  it('flags the hand-dated 2031 assistant: rule says 2034', () => {
    const c = checks('e2031_offline_assistant').find((k) => k.key === 'storedVsRule')
    expect(c.found).toBe(true)
    expect(c.before.year).toBe(2031)
    expect(c.after.year).toBe(2034)
  })
  it('flags too few examples for culture (1 real link)', () => {
    const c = checks('e2036_school_textbooks_are_written').find((k) => k.key === 'fewExamples')
    expect(c.found).toBe(true)
    expect(c.n).toBe(1)
    expect(JSON.stringify(c.after)).not.toBe(JSON.stringify(c.before))   // same median here, but range/confidence change
  })
  it('finds over-confident memories from the second pipeline run', () => {
    const c = checks('e2042_rural_maternity_wards_give').find((k) => k.key === 'confidenceDepth')
    expect(c.found).toBe(true)
    expect(c.after.confidence).toBeLessThan(c.before.confidence)
  })
  it('a clean memory passes the real checks', () => {
    const real = checks('e2032_a_snakebite_antivenom_designed').filter((k) => k.real)
    expect(real.every((k) => !k.found)).toBe(true)
  })
  it('duplicate replay is labelled as a replay', () => {
    const d = checks('e2032_a_snakebite_antivenom_designed').find((k) => k.key === 'duplicateReplay')
    expect(d.real).toBe(false)
    expect(d.link.gap).toBeGreaterThan(0)
  })
  it('past events have no result to check', () => {
    expect(checks('e2012_crispr')).toEqual([])
  })
  it('museum-wide audit lists the real anomalies', () => {
    const a = auditAll()
    expect(a.map((r) => r.id)).toContain('e2031_offline_assistant')
    expect(a.length).toBeGreaterThan(3)
  })
})

describe('decisions change the shown result', () => {
  it('accepting the 2031 → 2034 correction changes the displayed year; flagging keeps it', () => {
    const id = 'e2031_offline_assistant'
    expect(displayedResult(id, []).year).toBe(2031)
    const acc = [{ eventId: id, check: 'storedVsRule', action: 'accepted', reason: 'follow the rule' }]
    expect(displayedResult(id, acc)).toMatchObject({ year: 2034, corrected: ['storedVsRule'] })
    const flag = [...acc, { eventId: id, check: 'storedVsRule', action: 'flagged', reason: 'curator choice' }]
    expect(displayedResult(id, flag).year).toBe(2031)   // the latest decision wins
  })
})
