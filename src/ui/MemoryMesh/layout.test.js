import { describe, it, expect } from 'vitest'
import events from '../../data/events.json'
import edges from '../../data/edges.json'
import { buildMesh, relatedSet, visibleState, frame } from './layout.js'

describe('memory mesh layout', () => {
  it('fresh visit: all the past + only the first « ? » after 2026, never further', () => {
    const st = visibleState(events, edges, [])
    expect(events.filter((e) => !e.fictional).every((e) => st.get(e.id) === 'past')).toBe(true)
    const blurred = [...st].filter(([, s]) => s === 'blur').map(([id]) => id)
    expect(blurred).toContain('e2031_offline_assistant')
    expect(blurred).not.toContain('e2036_school_textbooks_are_written')   // its parent is not found yet
    expect([...st.values()]).not.toContain('future')
  })
  it('revealing a memory shows it and its next « ? »', () => {
    const st = visibleState(events, edges, ['e2031_offline_assistant'])
    expect(st.get('e2031_offline_assistant')).toBe('future')
    expect(st.get('e2036_school_textbooks_are_written')).toBe('blur')
  })
  it('one room per year, memories inside it, links between shown memories only', () => {
    const m = buildMesh(events, edges, [])
    expect(m.rooms.map((r) => r.year)).toContain(2006)
    expect(new Set(m.rooms.map((r) => r.year)).size).toBe(m.rooms.length)
    const ids = new Set(m.memories.map((x) => x.id))
    expect(m.links.every((l) => ids.has(l.from) && ids.has(l.to))).toBe(true)
    expect(m.rooms.find((r) => r.year === 2031).kind).toBe('blur')
  })
  it('an opened room spreads its memories', () => {
    const closed = buildMesh(events, edges, [], null).memories.filter((x) => x.year === 2023)
    const open = buildMesh(events, edges, [], 2023).memories.filter((x) => x.year === 2023)
    const spread = (ms) => Math.max(...ms.map((x) => x.pos[2])) - Math.min(...ms.map((x) => x.pos[2]))
    expect(spread(open)).toBeGreaterThan(spread(closed))
  })
  it('a branch = causes before + effects after', () => {
    const m = buildMesh(events, edges, [])
    const rel = relatedSet(['e2012_crispr'], m)
    expect(rel.has('e2013_crispr_human_cells')).toBe(true)
    expect(rel.has('e2023_casgevy')).toBe(true)
    expect(rel.has('e2016_alphago')).toBe(false)
    expect(frame(m.memories.map((x) => x.pos)).size).toBeGreaterThan(5)
  })
})
