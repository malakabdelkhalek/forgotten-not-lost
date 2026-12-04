import { describe, it, expect } from 'vitest'
import fr from '../i18n/fr.json'
import en from '../i18n/en.json'
import { LINE_KEYS, STORY_YEAR, RUMBLE_WORDS, corrupt, rumbleYear, wordAt, glitchedYear, lineTiming, shouldShowIntro, prosody } from './script.js'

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
  it('the rumble: words in both languages, corrupted letters, years running 2026 → 2046', () => {
    expect(RUMBLE_WORDS.fr.length).toBeGreaterThan(10)
    expect(RUMBLE_WORDS.en.length).toBe(RUMBLE_WORDS.fr.length)
    expect(corrupt('mémoire', 1, () => 0)).toBe('▓▓▓▓▓▓▓')
    expect(corrupt('mémoire', 0)).toBe('mémoire')
    expect(rumbleYear(0)).toBe(2026)
    expect(rumbleYear(0.5)).toBeLessThan(2036)
    expect(rumbleYear(1)).toBe(2046)
  })
  it('timing and word boundaries', () => {
    expect(lineTiming('Ne paniquez pas.').words).toBe(3)
    expect(lineTiming('Ne paniquez pas.', true).perWord).toBe(0)
    expect(wordAt('Ne paniquez pas.', 0)).toBe(0)
    expect(wordAt('Ne paniquez pas.', 3)).toBe(1)
  })
  it('is shown on a first visit, skipped after, replayed with ?intro', () => {
    expect(shouldShowIntro(false)).toBe(true)
    expect(shouldShowIntro(true, '')).toBe(false)
    expect(shouldShowIntro(true, '?intro')).toBe(true)
  })
  it('each sentence gets its own pace: short lines weigh, the last call is slowest, the P.S. is lighter', () => {
    expect(prosody('intro.line5', 'Ne paniquez pas.').rate).toBeLessThan(1)
    expect(prosody('intro.line9', 'Entrez. Souvenez-vous.').rate).toBeLessThan(prosody('intro.line5', 'Ne paniquez pas.').rate)
    expect(prosody('intro.ps', 'P.S. Trouvez la salle cachée de 2026.').pitch).toBeGreaterThan(1)
  })
})
