// Spoken lines with the browser's own speech synthesis (Web Speech API): no key, no network call,
// works on most systems. Two roles: the obscure AI of the intro (deep and slow) and Minute (higher, quicker).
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

const PREFS = {
  ai: { fr: [/Paul/i, /Henri/i, /Claude/i, /Thomas/i, /Google fran/i], en: [/Guy/i, /Ryan/i, /David/i, /Daniel/i, /George/i, /UK English Male/i] },
  mascot: { fr: [/Denise/i, /Julie/i, /Hortense/i, /Amelie/i, /Audrey/i, /Eloise/i], en: [/Aria/i, /Jenny/i, /Libby/i, /Zira/i, /Hazel/i, /Samantha/i, /UK English Female/i] },
}
export const ROLES = { ai: { pitch: 0.55, rate: 0.82 }, mascot: { pitch: 1.3, rate: 1.06 } }

/** The voice for a role: a preferred name first, else any voice in the language (Minute takes another one than the AI). */
export function pickVoice(lang, role, list = load()) {
  const inLang = list.filter((v) => (v.lang || '').toLowerCase().startsWith(lang))
  if (!inLang.length) return null
  const pref = (PREFS[role]?.[lang] || []).map((re) => inLang.find((v) => re.test(v.name))).find(Boolean)
  if (pref) return pref
  return role === 'mascot' ? inLang[1] || inLang[0] : inLang[0]
}

/** Speak one line. Cancels what was being said unless `queue`. Calls onend once (also on error / no speech). */
export function speak(text, { lang = 'fr', role = 'ai', pitch, rate, volume = 1, onend, onboundary, queue = false } = {}) {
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
  u.pitch = pitch ?? ROLES[role].pitch
  u.rate = rate ?? ROLES[role].rate
  u.volume = volume
  u.onend = fin
  u.onerror = fin
  if (onboundary) u.onboundary = onboundary
  s.speak(u)
  return u
}

export const stopSpeaking = () => synth()?.cancel()
