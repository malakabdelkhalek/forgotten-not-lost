// The obscure AI's script (WP4). Pure helpers, tested in script.test.js.
import GLITCHES from '../data/glitches.json'

// One sentence at a time, in this order. The last one is the P.S. about the hidden room.
export const LINE_KEYS = ['intro.line1', 'intro.line3', 'intro.line4', 'intro.line5',
  'intro.line6', 'intro.line7', 'intro.line9', 'intro.ps'] // 8 sentences (line2 and line8 were merged into line1 and line7)

export const STORY_YEAR = 2046
// Bug dans la matrice #5: while the AI reads "2046", the year flickers once to another one.
export const glitchedYear = (list = GLITCHES) => list.find((g) => g.type === 'introYear')?.shownYear ?? null

// The time-travel rumble: the AI mumbles broken words while the years run to 2046.
export const RUMBLE_MS = 4400
export const INHALE_MS = 380 // the last moment of the jump: silence, everything sucked into one point
export const RUMBLE_WORDS = {
  fr: ['souvenir', 'mémoire', 'oublié', 'avenir', 'retour', 'signal perdu', 'qui êtes-vous', 'archive', 'effacement',
    'vingt ans', 'tout noter', 'ne pas oublier', 'erreur', 'boucle', 'lumière', 'trop tard', 'encore', 'vous étiez là',
    'sauvegarde', 'hors ligne', 'réveil', 'plus vite', 'je vous vois', 'rien ne se perd'],
  en: ['memory', 'remember', 'forgotten', 'future', 'return', 'signal lost', 'who are you', 'archive', 'erasing',
    'twenty years', 'write it down', 'do not forget', 'error', 'loop', 'light', 'too late', 'again', 'you were there',
    'backup', 'offline', 'wake up', 'faster', 'I see you', 'nothing is lost'],
}
const GLYPHS = '▓░▒█#@%&∆¤§¿'

/** Break a word: some letters become glyphs (`rand` is injectable for tests). */
export function corrupt(word, amount = 0.35, rand = Math.random) {
  return [...word].map((ch) => (ch !== ' ' && rand() < amount ? GLYPHS[Math.floor(rand() * GLYPHS.length)] : ch)).join('')
}

/** The year shown during the rumble: 2026 → 2046, slow then faster (t from 0 to 1). */
export const rumbleYear = (t) => Math.min(2046, 2026 + Math.floor(20 * Math.pow(Math.max(0, Math.min(1, t)), 2.2)))

/** How long a sentence takes when there is no voice: one beat per word, then a hold. */
export function lineTiming(text, reduced = false) {
  const words = text.trim().split(/\s+/).length
  if (reduced) return { words, perWord: 0, hold: 1800 + 30 * text.length }
  return { words, perWord: 150, hold: 500 + 20 * text.length }
}

/** Index of the word that contains character `charIndex` (for the voice's word-boundary events). */
export const wordAt = (text, charIndex) => text.slice(0, charIndex).trim().split(/\s+/).filter(Boolean).length

/** Show the intro unless it was already seen/skipped; `?intro` in the URL always replays it. */
export const shouldShowIntro = (introSeen, search = '') => /[?&]intro(=|&|$)/.test(search) || !introSeen

/** Per-sentence prosody, so the AI does not read every line on the same flat tone: very short lines
 *  land a bit slower (weight), the closing "Entrez. Souvenez-vous." is the slowest, the P.S. lighter. */
export function prosody(key, text) {
  if (key === 'intro.ps') return { rate: 1.06, pitch: 1.1 }
  if (key === 'intro.line9') return { rate: 0.9, pitch: 0.96 }
  const words = text.trim().split(/\s+/).length
  if (words <= 4) return { rate: 0.95, pitch: 1 }
  if (words >= 7) return { rate: 1.04, pitch: 1 }
  return { rate: 1, pitch: 1 }
}
