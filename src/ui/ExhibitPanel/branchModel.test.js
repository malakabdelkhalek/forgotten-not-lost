import { describe, it, expect, vi } from 'vitest'
import { buildGraph, branchOfIn, isRevealableIn, isVisibleIn } from '../../state/graph.js'
import { buildBranchModel } from './branchModel.js'
import { requestReveal, setBetHandler } from './betBridge.js'

// past a(2006) → b(2012) → f1(2030) → f2(2035);  c(2012) → f1 ;  d(2020) hidden-free dead end
const ev = (id, year) => ({ id, year, fictional: year > 2026 })
const events = [ev('a', 2006), ev('b', 2012), ev('c', 2012), ev('d', 2020), ev('f1', 2030), ev('f2', 2035)]
const edges = [
  { from: 'a', to: 'b', type: 'led_to' },
  { from: 'b', to: 'f1', type: 'led_to' },
  { from: 'c', to: 'f1', type: 'solved_by' },
  { from: 'f1', to: 'f2', type: 'led_to' },
]
const g = buildGraph(events, edges)
const apiWith = (revealed) => ({
  getEvent: (id) => g.byId.get(id),
  branchOf: (id) => branchOfIn(g, id),
  isVisible: (id) => isVisibleIn(g, id, revealed),
  isRevealable: (id) => isRevealableIn(g, id, revealed),
  parentsOf: (id) => g.parents.get(id) || [],
  childrenOf: (id) => g.children.get(id) || [],
})

describe('buildBranchModel', () => {
  it('shows past nodes, blurs revealable future, hides deeper future', () => {
    const m = buildBranchModel('b', apiWith(new Set()))
    const byId = Object.fromEntries(m.nodes.map((n) => [n.id, n]))
    expect(byId.b.state).toBe('current')
    expect(byId.a.state).toBe('past')
    expect(byId.a.relation).toBe('ancestor')
    expect(byId.f1.state).toBe('revealable')
    expect(byId.f2).toBeUndefined()              // child of a hidden memory: not shown
    expect(m.edges.map((e) => `${e.from}>${e.to}`)).toEqual(['a>b', 'b>f1'])
  })

  it('after revealing f1: f1 is revealed and f2 becomes revealable', () => {
    const m = buildBranchModel('b', apiWith(new Set(['f1'])))
    const byId = Object.fromEntries(m.nodes.map((n) => [n.id, n]))
    expect(byId.f1.state).toBe('revealed')
    expect(byId.f2.state).toBe('revealable')
  })

  it('butterfly layout: ancestors left by ring, descendants right', () => {
    const m = buildBranchModel('f1', apiWith(new Set(['f1'])))
    const byId = Object.fromEntries(m.nodes.map((n) => [n.id, n]))
    expect(byId.f1).toMatchObject({ side: 'center', depth: 0 })
    expect(byId.b).toMatchObject({ side: 'left', depth: 1 })
    expect(byId.c).toMatchObject({ side: 'left', depth: 1 })
    expect(byId.a).toMatchObject({ side: 'left', depth: 2 })
    expect(byId.f2).toMatchObject({ side: 'right', depth: 1, state: 'revealable' })
    expect([byId.b.index, byId.c.index].sort()).toEqual([0, 1])
    expect(byId.b.count).toBe(2)
    expect(m.maxLeft).toBe(2)
    expect(m.maxRight).toBe(1)
  })

  it('dead end → only the current node', () => {
    expect(buildBranchModel('d', apiWith(new Set())).nodes).toHaveLength(1)
  })

  it('unknown id → empty model', () => {
    expect(buildBranchModel('nope', apiWith(new Set())).nodes).toEqual([])
  })
})

describe('betBridge', () => {
  it('reveals directly when no bet handler is registered', () => {
    setBetHandler(null)
    const done = vi.fn()
    requestReveal('f1', done)
    expect(done).toHaveBeenCalledOnce()
  })
  it('waits for the bet, calls onDone once', () => {
    let finish
    setBetHandler((id, onDone) => { finish = onDone })
    const done = vi.fn()
    requestReveal('f1', done)
    expect(done).not.toHaveBeenCalled()
    finish(); finish()
    expect(done).toHaveBeenCalledOnce()
  })
  it('a crashing bet UI never blocks the reveal', () => {
    setBetHandler(() => { throw new Error('boom') })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const done = vi.fn()
    requestReveal('f1', done)
    expect(done).toHaveBeenCalledOnce()
    spy.mockRestore()
    setBetHandler(null)
  })
})
