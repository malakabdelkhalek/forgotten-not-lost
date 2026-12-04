// The obscure AI's script (WP4). Pure helpers, tested in script.test.js.
import GLITCHES from '../data/glitches.json'

// One sentence at a time, in this order. The last one is the P.S. about the hidden room.
export const LINE_KEYS = ['intro.line1', 'intro.line2', 'intro.line3', 'intro.line4', 'intro.line5',
  'intro.line6', 'intro.line7', 'intro.line8', 'intro.ps']

export const STORY_YEAR = 2046
// Bug dans la matrice #5: while the AI reads "2046", the year flickers once to another one.
export const glitchedYear = (list = GLITCHES) => list.find((g) => g.type === 'introYear')?.shownYear ?? null

/** How long a sentence takes: one beat per word while it is "read", then a hold proportional to its length. */
export function lineTiming(text, reduced = false) {
  const words = text.trim().split(/\s+/).length
  if (reduced) return { words, perWord: 0, hold: 2400 + 35 * text.length }
  return { words, perWord: 190, hold: 1200 + 28 * text.length }
}

/** Show the intro unless it was already seen/skipped; `?intro` in the URL always replays it. */
export const shouldShowIntro = (introSeen, search = '') => /[?&]intro(=|&|$)/.test(search) || !introSeen
