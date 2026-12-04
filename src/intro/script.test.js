import { describe, it, expect } from 'vitest'
import fr from '../i18n/fr.json'
import en from '../i18n/en.json'
import { LINE_KEYS, STORY_YEAR, glitchedYear, lineTiming, shouldShowIntro } from './script.js'

describe('intro script', () => {
  it('every line exists in FR and EN, is short, and ends with the hidden-room P.S.', () => {
    for (const k of LINE_KEYS) {
      for (const d of [fr, en]) {
        expect(d[k]).toBeTruthy()
        expect(d[k].length).toBeLessThan(60)
      }
    }
    expect(LINE_KEYS.at(-1)).toBe('intro.ps')
    expect(fr['intro.ps']).toMatch(/2026/)
    expect(en['intro.line3']).toMatch(/\{year\}/)
    expect(STORY_YEAR).toBe(2046)
  })
  it('the 2046 line glitches once to another year (Bug dans la matrice)', () => {
    expect(glitchedYear()).toBe(2064)
  })
  it('timing: one beat per word, none in reduced motion', () => {
    expect(lineTiming('Ne paniquez pas.').words).toBe(3)
    expect(lineTiming('Ne paniquez pas.', true).perWord).toBe(0)
  })
  it('is shown on a first visit, skipped after, replayed with ?intro', () => {
    expect(shouldShowIntro(false)).toBe(true)
    expect(shouldShowIntro(true, '')).toBe(false)
    expect(shouldShowIntro(true, '?intro')).toBe(true)
  })
})
