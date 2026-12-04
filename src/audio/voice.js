// Spoken lines with the browser's own speech synthesis (Web Speech API): no key, no network call,
// works on most systems. Two roles: the obscure AI of the intro (deep, calm, fluent) and Minute (higher, quicker).
// Text is always on screen too, so the voice is a bonus: if speech is missing, everything still works.
const synth = () => (typeof window !== 'undefined' && window.speechSynthesis) || null
export const canSpeak = () => Boolean(synth())

let cache = []
function load() {
  const s = synth()
  if (!s) return cache
  const v = s.getVoices()
  if (v.length) cache = v
  return cache
}
if (synth()?.addEventListener) synth().addEventListener('voiceschanged', load)

// Natural (neural) voices sound far more human than the old desktop ones: Edge exposes
// "Microsoft Henri Online (Natural)", Chrome "Google français", macOS / iOS "(Enhanced)" / "(Premium)".
export const NATURAL = /Natural|Neural|Online|Premium|Enhanced|Google/i
const PREFS = {
  ai: {
    fr: [/Henri/i, /Remy/i, /Alain/i, /Jerome/i, /Yves/i, /Claude/i, /Thomas/i, /Paul/i, /Google fran/i],
    en: [/Andrew/i, /Guy/i, /Brian/i, /Ryan/i, /Christopher/i, /Daniel/i, /David/i, /George/i, /UK English Male/i],
  },
  mascot: {
    fr: [/Denise/i, /Vivienne/i, /Eloise/i, /Coralie/i, /Julie/i, /Hortense/i, /Amelie/i, /Audrey/i],
    en: [/Aria/i, /Jenny/i, /Ava/i, /Emma/i, /Libby/i, /Sonia/i, /Zira/i, /Hazel/i, /Samantha/i, /UK English Female/i],
  },
}
// Old desktop voices need a push to sound fluent; natural voices already have a human pace, so they
// are only nudged (a natural voice with a strong pitch shift sounds artificial).
export const ROLES = { ai: { pitch: 0.7, rate: 1.05 }, mascot: { pitch: 1.25, rate: 1.18 } }
const ROLES_NATURAL = { ai: { pitch: 0.82, rate: 1.04 }, mascot: { pitch: 1.12, rate: 1.1 } }
export const roleTone = (role, voice) => (voice && NATURAL.test(voice.name) ? ROLES_NATURAL : ROLES)[role]

/** The voice for a role: a natural voice with a preferred name first, then any preferred name, then any
 *  natural voice, then any voice in the language (Minute takes another one than the AI). */
export function pickVoice(lang, role, list = load()) {
  const inLang = list.filter((v) => (v.lang || '').toLowerCase().startsWith(lang))
  if (!inLang.length) return null
  const prefs = PREFS[role]?.[lang] || []
  const byPref = (pool) => prefs.map((re) => pool.find((v) => re.test(v.name))).find(Boolean)
  const natural = inLang.filter((v) => NATURAL.test(v.name))
  const pref = byPref(natural) || byPref(inLang)
  if (pref) return pref
  const pool = natural.length ? natural : inLang
  return role === 'mascot' ? pool[1] || pool[0] : pool[0]
}

/** Speak one line. Cancels what was being said unless `queue`. Calls onend once (also on error / no speech). */
export function speak(text, { lang = 'fr', role = 'ai', pitch, rate, scale, volume = 1, onend, onboundary, queue = false } = {}) {
  const s = synth()
  let done = false
  const fin = () => { if (!done) { done = true; onend?.() } }
  if (!s || !text) { fin(); return null }
  if (!queue) s.cancel()
  s.resume?.()
  const u = new SpeechSynthesisUtterance(text)
  const v = pickVoice(lang, role)
  if (v) u.voice = v
  u.lang = v?.lang || (lang === 'fr' ? 'fr-FR' : 'en-GB')
  const tone = roleTone(role, v)
  u.pitch = pitch ?? tone.pitch * (scale?.pitch ?? 1) // scale: per-sentence prosody on top of the role's tone
  u.rate = rate ?? tone.rate * (scale?.rate ?? 1)
  u.volume = volume
  u.onend = fin
  u.onerror = fin
  if (onboundary) u.onboundary = onboundary
  s.speak(u)
  return u
}

export const stopSpeaking = () => synth()?.cancel()
