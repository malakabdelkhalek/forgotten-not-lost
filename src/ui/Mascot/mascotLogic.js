// Minute's brain (WP10): which app situation makes the mascot react, how, and whether it may speak.
// Pure functions (no React, no store) so the rules are easy to test and to explain to the jury.
//
// Intrusion level (settings.mascotLevel, the slider): 0 = silent … 4 = chatty.
//   - The face ALWAYS reacts (a small, quiet cue).
//   - A speech bubble only appears when the level is high enough for that situation,
//     and not more often than the level's cooldown allows.
//   - Useful tips (hidden room, how to reveal, accessible mode) speak from level 1, ignore the
//     cooldown, show only once (remembered in settings.mascotSeen) and stay until closed.
// Clippy mode (settings.mascotClippy): acts as level 4, no cooldown, Clippy-style lines. For fun.

export const MAX_LEVEL = 4
export const MOODS = ['idle', 'wave', 'happy', 'worried', 'think', 'sleepy']

/** Situation → reaction. minLevel = lowest slider level at which a bubble may appear. */
export const SITUATIONS = {
  hello: { mood: 'wave', minLevel: 2 }, // arrival in the museum
  year: { mood: 'happy', minLevel: 3 }, // new room (store currentYear)
  exhibit: { mood: 'think', minLevel: 4 }, // exhibit opened (store selectedEventId)
  reveal: { mood: 'happy', minLevel: 2, ends: 'ghost' }, // a forgotten memory was revealed (store reveal)
  idle: { mood: 'sleepy', minLevel: 2 }, // ~60 s without any input
  ghost: { mood: 'think', minLevel: 1, useful: true, once: true }, // first room with a forgotten memory
  hidden: { mood: 'wave', minLevel: 1, useful: true, once: true }, // 2026: hint about the hidden room
  keyboard: { mood: 'think', minLevel: 1, useful: true, once: true }, // keyboard-only use → accessible mode
  asking: { mood: 'think', minLevel: 0 }, // the visitor asked the copilot something
  degraded: { mood: 'worried', minLevel: 0 }, // copilot answered in simple mode (AI unreachable)
  uncertain: { mood: 'think', minLevel: 0 }, // copilot is not sure
  answered: { mood: 'happy', minLevel: 0 }, // copilot answered with the AI
}

/** Minimum time between two bubbles, per level (useful tips ignore it). */
export const COOLDOWN_MS = [Infinity, Infinity, 25000, 10000, 0]

export const clampLevel = (level) => {
  const n = Number.isFinite(Number(level)) ? Math.round(Number(level)) : 2
  return Math.min(MAX_LEVEL, Math.max(0, n))
}

/**
 * Decide the reaction to a situation.
 * Returns null for an unknown situation, else { kind, mood, speak, useful, textKey, clippy }.
 */
export function decide(kind, { level = 2, clippy = false, minimised = false, now = 0, lastSpokeAt = -Infinity, seen = [] } = {}) {
  const s = SITUATIONS[kind]
  if (!s) return null
  const eff = clippy ? MAX_LEVEL : clampLevel(level)
  const alreadySeen = Boolean(s.once) && seen.includes(kind)
  let speak = !minimised && !alreadySeen && eff >= s.minLevel && s.minLevel > 0
  if (speak && !s.useful && !clippy && now - lastSpokeAt < COOLDOWN_MS[eff]) speak = false
  return {
    kind,
    mood: s.mood,
    speak,
    useful: Boolean(s.useful),
    ends: s.ends || null,
    textKey: `mascot.say.${kind}`,
    clippy: Boolean(clippy),
  }
}

/** A useful tip on screen is never pushed away by small talk (unless the visitor just did what it
 *  explained, e.g. a reveal ends the "how to reveal" tip); anything replaces small talk. */
export function shouldReplace(current, next) {
  if (!next?.speak) return false
  if (!current) return true
  if (next.ends && current.kind === next.ends) return true
  return !(current.useful && !next.useful)
}

/** Keyboard-only detector: n navigation keys in a row with no pointer use → suggest accessible mode. */
export const KEYBOARD_TIP_AFTER = 8
const NAV_KEYS = new Set(['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Escape'])
export function nextKeyboardCount(count, input) {
  if (input === 'pointer') return 0
  return NAV_KEYS.has(input) ? count + 1 : count
}

export const IDLE_AFTER_MS = 60000
