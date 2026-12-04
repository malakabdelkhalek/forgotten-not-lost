import { describe, it, expect } from 'vitest'
import { decide, shouldReplace, nextKeyboardCount, clampLevel, SITUATIONS, COOLDOWN_MS, KEYBOARD_TIP_AFTER } from './mascotLogic.js'

describe('mascot decide()', () => {
  it('ignores unknown situations', () => {
    expect(decide('nope')).toBeNull()
  })

  it('always changes the face, even when silent', () => {
    const d = decide('reveal', { level: 0 })
    expect(d.mood).toBe('happy')
    expect(d.speak).toBe(false)
  })

  it('reacts to at least 3 distinct situations with different moods', () => {
    const moods = new Set(['year', 'reveal', 'degraded', 'idle', 'hello'].map((k) => decide(k, { level: 4 }).mood))
    expect(moods.size).toBeGreaterThanOrEqual(3)
  })

  it('speaks more as the slider goes from discreet to chatty', () => {
    const spoken = (level) => Object.keys(SITUATIONS).filter((k) => decide(k, { level }).speak).length
    expect(spoken(0)).toBe(0)
    for (let l = 1; l <= 4; l++) expect(spoken(l)).toBeGreaterThanOrEqual(spoken(l - 1))
    expect(spoken(4)).toBeGreaterThan(spoken(1))
  })

  it('level 1 only gives useful tips', () => {
    const kinds = Object.keys(SITUATIONS).filter((k) => decide(k, { level: 1 }).speak)
    expect(kinds.length).toBeGreaterThan(0)
    expect(kinds.every((k) => SITUATIONS[k].useful)).toBe(true)
  })

  it('respects the cooldown for small talk but not for useful tips', () => {
    const now = 100000
    const recent = now - COOLDOWN_MS[2] / 2
    expect(decide('reveal', { level: 2, now, lastSpokeAt: recent }).speak).toBe(false)
    expect(decide('reveal', { level: 2, now, lastSpokeAt: now - COOLDOWN_MS[2] - 1 }).speak).toBe(true)
    expect(decide('hidden', { level: 2, now, lastSpokeAt: now }).speak).toBe(true)
  })

  it('shows a useful tip only once', () => {
    expect(decide('ghost', { level: 2 }).speak).toBe(true)
    expect(decide('ghost', { level: 2, seen: ['ghost'] }).speak).toBe(false)
  })

  it('never speaks when minimised', () => {
    expect(decide('hidden', { level: 4, minimised: true }).speak).toBe(false)
  })

  it('Clippy mode acts as the chattiest level with no cooldown', () => {
    const d = decide('exhibit', { level: 0, clippy: true, now: 10, lastSpokeAt: 9 })
    expect(d.speak).toBe(true)
    expect(d.clippy).toBe(true)
  })

  it('clamps strange slider values', () => {
    expect(clampLevel(9)).toBe(4)
    expect(clampLevel(-3)).toBe(0)
    expect(clampLevel(undefined)).toBe(2)
    expect(clampLevel('3')).toBe(3)
  })
})

describe('shouldReplace()', () => {
  const tip = { useful: true, speak: true }
  const talk = { useful: false, speak: true }
  it('small talk never pushes a useful tip away', () => {
    expect(shouldReplace(tip, talk)).toBe(false)
    expect(shouldReplace(talk, tip)).toBe(true)
    expect(shouldReplace(null, talk)).toBe(true)
    expect(shouldReplace(null, { ...talk, speak: false })).toBe(false)
  })
  it('a reveal closes the "how to reveal" tip it answers', () => {
    expect(shouldReplace({ kind: 'ghost', useful: true }, decide('reveal', { level: 2 }))).toBe(true)
    expect(shouldReplace({ kind: 'hidden', useful: true }, decide('reveal', { level: 2 }))).toBe(false)
  })
})

describe('keyboard-only detector', () => {
  it('counts navigation keys and resets on pointer use', () => {
    let n = 0
    for (let i = 0; i < KEYBOARD_TIP_AFTER; i++) n = nextKeyboardCount(n, 'Tab')
    expect(n).toBe(KEYBOARD_TIP_AFTER)
    expect(nextKeyboardCount(n, 'a')).toBe(n)
    expect(nextKeyboardCount(n, 'pointer')).toBe(0)
  })
})
