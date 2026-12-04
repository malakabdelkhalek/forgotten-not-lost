// Intro (owner: Youssef, WP4). The story: you asked the AI something, it sent you to the future,
// you wrote everything down, then a flash of light wiped your memory. Now the AI tells you what happened.
//  1. "chat":   a plain-looking chatbot (mnemosyne-46). Any question gets one reply: "Let me show you."
//  2. "rumble": time travel. The AI mumbles broken words (voice + floating corrupted words), the years run
//               2026 → 2046, the screen shakes and drifts, light builds up. Low drone (WebAudio).
//  3. "flash":  one flashbang (a single white flash, far under 3 per second) that fades out slowly, with a boom
//               and a ringing in the ears. Reduced motion: no white, a slow fade; no shaking, no flying words.
//  4. "story":  on black, the AI reads one short sentence at a time OUT LOUD (Web Speech API) while its
//               words light up; each fades in and out. 2046 glitches once (Bug dans la matrice #5). Ends on the P.S.
// "Skip intro" is always visible; skipping or finishing is remembered (settings.introSeen). ?intro replays it.
// The voice can be turned off (settings.voice, shared with Minute). Screen readers get each full sentence once.
import { useCallback, useEffect, useRef, useState } from 'react'
import { t } from '../i18n/index.js'
import { useMuseum } from '../state/store.js'
import { canSpeak, speak, stopSpeaking } from '../audio/voice.js'
import { flashbang, hum, riser } from '../audio/sfx.js'
import { LINE_KEYS, STORY_YEAR, RUMBLE_MS, INHALE_MS, RUMBLE_WORDS, corrupt, glitchedYear, lineTiming, prosody, rumbleYear, wordAt } from './script.js'
import './Intro.css'
import { MemoryMeshIntro } from '../ui/MemoryMesh/MemoryMesh.jsx' // WP20 (Malak): the memory plan drifting behind the AI; remove with the line below to drop it

const FADE_OUT = 350
const FLASH_MS = 3600
const SUGGESTIONS = ['intro.suggest1', 'intro.suggest2', 'intro.suggest3']
const rand = (a, b) => a + Math.random() * (b - a)
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

export default function Intro({ lang, onDone }) {
  const reduced = useMuseum((s) => s.settings.reducedMotion)
  const voice = useMuseum((s) => s.settings.voice !== false) && canSpeak()
  const setSetting = useMuseum((s) => s.setSetting)
  const [phase, setPhase] = useState('chat') // chat | rumble | flash | story | leave
  const [value, setValue] = useState('')
  const [asked, setAsked] = useState(null)
  const [reply, setReply] = useState(null)
  const [flying, setFlying] = useState([]) // rumble words on screen
  const [year, setYear] = useState(2026)
  const [line, setLine] = useState(0)
  const [shown, setShown] = useState(0)
  const [out, setOut] = useState(false)
  const [glitch, setGlitch] = useState(false)
  const [progress, setProgress] = useState(0) // 0 → 1 through the jump: drives shake, tunnel, tears
  const [inhale, setInhale] = useState(false)
  const [tears, setTears] = useState([]) // screen tears during the jump
  const humStop = useRef(() => {})
  const glitched = useRef(false)
  const storyRef = useRef(null)
  const voiceRef = useRef(voice)
  voiceRef.current = voice

  const finish = useCallback(() => {
    stopSpeaking()
    setSetting('introSeen', true)
    onDone()
  }, [onDone, setSetting])
  useEffect(() => () => { stopSpeaking(); humStop.current() }, [])

  // 1 → the AI "thinks", types its reply (and says it), then the rumble.
  const ask = (text) => {
    if (asked !== null) return
    if (voiceRef.current && !reduced) humStop.current = hum() // it heard you
    setAsked(text.trim() || '…')
    setValue('')
  }
  useEffect(() => {
    if (asked === null) return
    const full = t('intro.reply', lang)
    const timers = []
    timers.push(setTimeout(() => setReply(''), 300))
    const start = reduced ? 300 : 500
    timers.push(setTimeout(() => { if (voiceRef.current) speak(full, { lang, role: 'ai' }) }, start))
    let at = start // types like someone hesitating: a beat after the "…"
    if (reduced) timers.push(setTimeout(() => setReply(full), start))
    else for (let i = 1; i <= full.length; i++) {
      at += full[i - 1] === '…' ? 520 : 34
      const shown = full.slice(0, i)
      timers.push(setTimeout(() => setReply(shown), at))
    }
    timers.push(setTimeout(() => setPhase('rumble'), at + (reduced ? 900 : 650)))
    return () => timers.forEach(clearTimeout)
  }, [asked]) // eslint-disable-line react-hooks/exhaustive-deps

  // 2 → the rumble: corrupted words everywhere, years running, a mumbling voice, a low drone.
  useEffect(() => {
    if (phase !== 'rumble') return
    const pool = RUMBLE_WORDS[lang] || RUMBLE_WORDS.fr
    const t0 = performance.now()
    let id = 0
    const spawn = setInterval(() => {
      const p = (performance.now() - t0) / RUMBLE_MS
      setFlying((ws) => [...ws.slice(reduced ? -10 : -34), {
        id: id++, text: corrupt(pick(pool), 0.15 + 0.5 * p), x: rand(4, 86), y: rand(8, 86),
        size: rand(0.8, 1.6 + 2.6 * p), rot: rand(-14, 14), dur: rand(0.8, 1.7),
      }])
    }, reduced ? 450 : 105)
    const years = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / RUMBLE_MS)
      setYear(rumbleYear(p)); setProgress(p)
    }, 60)
    // screen tears: thin bands of the screen that invert and slip sideways, more and more often
    let tearId = 0
    const tearTimers = []
    const tear = () => {
      const p = (performance.now() - t0) / RUMBLE_MS
      if (p > 1) return
      setTears((ts) => [...ts.slice(-5), { id: tearId++, top: rand(0, 95), h: rand(0.3, 1.2 + 4 * p), dx: rand(-40, 40) * (0.3 + p) }])
      tearTimers.push(setTimeout(tear, rand(60, 420) * (1 - 0.8 * p)))
    }
    if (!reduced) tearTimers.push(setTimeout(tear, 350))
    humStop.current()
    let stopRiser = () => {}
    const timers = []
    if (voiceRef.current) {
      stopRiser = riser(RUMBLE_MS, INHALE_MS)
      for (let k = 0; k < 6; k++) {
        const words = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, () => pick(pool)).join(', ')
        speak(words, { lang, role: 'ai', queue: k > 0, rate: rand(1.3, 2.1), pitch: rand(0.1, 1.9), volume: 0.85 })
      }
    }
    // the inhale: voices cut, everything is sucked into one point, a breath of silence... then the flash
    timers.push(setTimeout(() => { stopSpeaking(); setInhale(true); setTears([]) }, RUMBLE_MS - INHALE_MS))
    timers.push(setTimeout(() => { setPhase('flash') }, RUMBLE_MS))
    return () => { clearInterval(spawn); clearInterval(years); timers.forEach(clearTimeout); tearTimers.forEach(clearTimeout); stopRiser() }
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  // 3 → the flashbang, then black.
  useEffect(() => {
    if (phase !== 'flash') return
    if (voiceRef.current && !reduced) flashbang(FLASH_MS - 800)
    const id = setTimeout(() => setPhase('story'), reduced ? 2200 : FLASH_MS)
    return () => clearTimeout(id)
  }, [phase, reduced])

  // 4 → one sentence: spoken out loud, its words light up as they are read, then it fades out.
  const text = t(LINE_KEYS[line], lang, { year: STORY_YEAR })
  const words = text.split(/\s+/)
  const next = useCallback(() => {
    stopSpeaking()
    if (line >= LINE_KEYS.length - 1) { setPhase('leave'); return }
    setOut(false); setShown(0); setLine((l) => l + 1)
  }, [line])

  useEffect(() => {
    if (phase !== 'story') return
    storyRef.current?.focus()
    let alive = true
    let ended = false
    const timers = []
    const after = (ms, f) => timers.push(setTimeout(() => { if (alive) f() }, ms))
    const spoken = voiceRef.current
    const { perWord, hold } = lineTiming(text, reduced)
    const beat = perWord // with a voice, the words follow the voice itself (boundary events); this is only the floor
    const readEnd = reduced ? 0 : 300 + words.length * beat
    let voiceDone = !spoken
    let readDone = false
    const end = () => {
      if (ended || !voiceDone || !readDone) return
      ended = true
      const wait = spoken ? 120 : hold
      after(wait, () => setOut(true))
      after(wait + FADE_OUT, next)
    }
    if (reduced) setShown(words.length)
    else words.forEach((_, i) => after(300 + i * beat, () => setShown((s) => Math.max(s, i + 1))))
    after(readEnd, () => { readDone = true; end() })
    if (spoken) {
      after(60, () => speak(text, {
        lang, role: 'ai', scale: prosody(LINE_KEYS[line], text),
        onboundary: (e) => { if (alive && (!e.name || e.name === 'word')) setShown((s) => Math.max(s, wordAt(text, e.charIndex) + 1)) },
        onend: () => { if (!alive) return; voiceDone = true; setShown(words.length); end() },
      }))
      after(readEnd + 1500 + 90 * text.length, () => { voiceDone = true; end() }) // never get stuck on a silent voice (~90 ms per character is slower than any voice at rate 1.05)
    }
    const yearAt = words.findIndex((w) => w.includes(String(STORY_YEAR)))
    if (yearAt >= 0 && glitchedYear() && !glitched.current) {
      glitched.current = true
      const at = 300 + yearAt * beat + 500
      after(at, () => setGlitch(true))
      after(at + 260, () => setGlitch(false))
    }
    return () => { alive = false; timers.forEach(clearTimeout) }
  }, [phase, line, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'leave') return
    const id = setTimeout(finish, reduced ? 200 : 400)
    return () => clearTimeout(id)
  }, [phase, finish, reduced])

  // Keyboard: Esc skips everything; in the story, Enter / Space / → go to the next sentence.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); finish(); return }
      if (phase === 'story' && ['Enter', ' ', 'ArrowRight'].includes(e.key) && e.target.tagName !== 'BUTTON') {
        e.preventDefault(); next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, next, finish])

  const toggleVoice = () => {
    if (voice) stopSpeaking()
    setSetting('voice', !voice)
  }
  const isPS = LINE_KEYS[line] === 'intro.ps'

  return (
    <section className={`intro intro-${phase}${reduced ? ' is-reduced' : ''}${inhale ? ' is-inhale' : ''}`} aria-labelledby="intro-title"
      style={{ '--p': progress, '--amp': 0.4 + 3.2 * progress }}>
      <h1 id="intro-title" className="visually-hidden">{t('app.title', lang)}</h1>

      {(phase === 'chat' || phase === 'rumble') && (
        <div className={`ai${asked !== null ? ' is-heard' : ''}`}>
          <MemoryMeshIntro />
          <div className="ai-top">
            <span className="ai-model"><span className="ai-dot" aria-hidden="true" />{t('intro.model', lang)}</span>
            <button type="button" className="ai-lang" onClick={() => setSetting('lang', lang === 'fr' ? 'en' : 'fr')}
              lang={lang === 'fr' ? 'en' : 'fr'}>{t('lang.switch', lang)}</button>
          </div>

          <div className="ai-center">
            {asked === null ? (
              <>
                <div className="ai-orb" aria-hidden="true" />
                <p className="ai-greeting">{t('intro.greeting', lang)}</p>
              </>
            ) : (
              <div className="ai-log" aria-live="polite">
                <p className="ai-msg ai-user">{asked}</p>
                <div className="ai-msg ai-bot">
                  <span className="ai-orb ai-orb-small" aria-hidden="true" />
                  {reply === null || reply === '' ? (
                    <span className="ai-typing" aria-label={t('intro.thinking', lang)}><i /><i /><i /></span>
                  ) : <span className="ai-reply">{phase === 'rumble' ? corrupt(reply, 0.4) : reply}</span>}
                </div>
              </div>
            )}
          </div>

          <div className="ai-bottom">
            {asked === null && (
              <div className="ai-suggest">
                {SUGGESTIONS.map((k) => (
                  <button key={k} type="button" onClick={() => ask(t(k, lang))}>{t(k, lang)}</button>
                ))}
              </div>
            )}
            <form className="ai-input" onSubmit={(e) => { e.preventDefault(); ask(value) }}>
              <label htmlFor="intro-input" className="visually-hidden">{t('intro.placeholder', lang)}</label>
              <input id="intro-input" autoFocus value={value} onChange={(e) => setValue(e.target.value)}
                placeholder={t('intro.placeholder', lang)} autoComplete="off" disabled={asked !== null} />
              <button type="submit" aria-label={t('intro.send', lang)} disabled={asked !== null}>↑</button>
            </form>
            <p className="ai-disclaimer">{t('intro.disclaimer', lang)}</p>
          </div>

          {phase === 'rumble' && (
            <div className="rumble" aria-hidden="true">
              <div className="rumble-tunnel" />
              <div key={year} className="rumble-year">{year}</div>
              {tears.map((x) => (
                <span key={x.id} className="rumble-tear" style={{ top: `${x.top}%`, height: `${x.h}%`, '--dx': `${x.dx}px` }} />
              ))}
              {flying.map((w) => (
                <span key={w.id} className="rumble-word"
                  style={{ left: `${w.x}%`, top: `${w.y}%`, fontSize: `${w.size}rem`, '--rot': `${w.rot}deg`, animationDuration: `${w.dur}s` }}>
                  {w.text}
                </span>
              ))}
              <div className="rumble-scan" />
              <div className="rumble-light" style={{ animationDuration: `${RUMBLE_MS - INHALE_MS}ms` }} />
              <div className="rumble-point" />
            </div>
          )}
        </div>
      )}

      {phase === 'flash' && <div className="intro-flash" aria-hidden="true" style={{ '--flash-ms': `${FLASH_MS}ms` }} />}

      {(phase === 'story' || phase === 'leave') && (
        <div className="story" ref={storyRef} tabIndex={-1} onClick={next} aria-label={t('intro.storyLabel', lang)}>
          <p className="visually-hidden" aria-live="polite">{text}</p>
          <p key={`${line}-${lang}`} className={`story-line${isPS ? ' is-ps' : ''}${out || phase === 'leave' ? ' is-out' : ''}`}
            aria-hidden="true">
            {words.map((w, i) => (
              <span key={i} className={`story-word${i < shown ? ' is-read' : ''}`}>
                {glitch && w.includes(String(STORY_YEAR))
                  ? <span className="story-glitch">{w.replace(String(STORY_YEAR), String(glitchedYear()))}</span>
                  : w}{' '}
              </span>
            ))}
          </p>
          <p className="story-hint" aria-hidden="true">{t('intro.continue', lang)}</p>
        </div>
      )}

      <div className="intro-controls">
        {canSpeak() && (
          <button type="button" className="intro-voice" onClick={toggleVoice} aria-pressed={voice}
            aria-label={t(voice ? 'intro.voiceOff' : 'intro.voiceOn', lang)} title={t(voice ? 'intro.voiceOff' : 'intro.voiceOn', lang)}>
            <span aria-hidden="true">{voice ? '🔊' : '🔇'}</span> {t('intro.voice', lang)}
          </button>
        )}
        <button type="button" className="intro-skip" onClick={finish}>{t('intro.skip', lang)}</button>
      </div>
    </section>
  )
}
