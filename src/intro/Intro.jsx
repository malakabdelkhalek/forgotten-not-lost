// Intro (owner: Youssef, WP4). Three acts:
//  1. "chat": a plain-looking AI chatbot (mnemosyne-46). Any question, even gibberish, gets one reply.
//  2. "flash": a single flashbang (one flash, well under the 3-per-second limit), then black.
//     Reduced motion: no white flash, a slow fade to black instead.
//  3. "story": the obscure AI reads one short sentence at a time, word by word; each fades in and out.
//     The year 2046 glitches once (Bug dans la matrice #5). It ends on the P.S. and opens the museum.
// "Skip intro" is always visible; skipping or finishing is remembered (settings.introSeen). ?intro replays it.
// Screen readers get each full sentence once through an aria-live region; Enter / Space / → go faster, Esc skips.
import { useCallback, useEffect, useRef, useState } from 'react'
import { t } from '../i18n/index.js'
import { useMuseum } from '../state/store.js'
import { LINE_KEYS, STORY_YEAR, glitchedYear, lineTiming } from './script.js'
import './Intro.css'

const FADE_OUT = 650
const SUGGESTIONS = ['intro.suggest1', 'intro.suggest2', 'intro.suggest3']

export default function Intro({ lang, onDone }) {
  const reduced = useMuseum((s) => s.settings.reducedMotion)
  const setSetting = useMuseum((s) => s.setSetting)
  const [phase, setPhase] = useState('chat') // chat | flash | story | leave
  const [value, setValue] = useState('')
  const [asked, setAsked] = useState(null)
  const [reply, setReply] = useState(null) // null = not yet, '' … full = typing
  const [line, setLine] = useState(0)
  const [shown, setShown] = useState(0) // words already "read"
  const [out, setOut] = useState(false) // current sentence fading out
  const [glitch, setGlitch] = useState(false)
  const glitched = useRef(false)
  const storyRef = useRef(null)

  const finish = useCallback(() => {
    setSetting('introSeen', true)
    onDone()
  }, [onDone, setSetting])

  // Act 1 → the AI "thinks", types its one reply, then the flash.
  const ask = (text) => {
    if (asked !== null) return
    setAsked(text.trim() || '…')
    setValue('')
  }
  useEffect(() => {
    if (asked === null) return
    const full = t('intro.reply', lang)
    const timers = []
    timers.push(setTimeout(() => setReply(''), 300))
    const start = reduced ? 600 : 1500
    if (reduced) timers.push(setTimeout(() => setReply(full), start))
    else for (let i = 1; i <= full.length; i++) timers.push(setTimeout(() => setReply(full.slice(0, i)), start + i * 45))
    timers.push(setTimeout(() => setPhase('flash'), start + full.length * (reduced ? 0 : 45) + 1300))
    return () => timers.forEach(clearTimeout)
  }, [asked]) // eslint-disable-line react-hooks/exhaustive-deps

  // Act 2 → black, then the story.
  useEffect(() => {
    if (phase !== 'flash') return
    const id = setTimeout(() => setPhase('story'), reduced ? 1100 : 1700)
    return () => clearTimeout(id)
  }, [phase, reduced])

  // Act 3 → one sentence: words appear one by one, hold, fade out, next.
  const text = t(LINE_KEYS[line], lang, { year: STORY_YEAR })
  const words = text.split(/\s+/)
  const next = useCallback(() => {
    if (line >= LINE_KEYS.length - 1) { setPhase('leave'); return }
    setOut(false); setShown(0); setLine((l) => l + 1)
  }, [line])

  useEffect(() => {
    if (phase !== 'story') return
    storyRef.current?.focus()
    const { perWord, hold } = lineTiming(text, reduced)
    const timers = []
    if (reduced) setShown(words.length)
    else words.forEach((_, i) => timers.push(setTimeout(() => setShown(i + 1), 500 + i * perWord)))
    const readEnd = 500 + words.length * perWord
    const yearAt = words.findIndex((w) => w.includes(String(STORY_YEAR)))
    const other = glitchedYear()
    if (yearAt >= 0 && other && !glitched.current) {
      glitched.current = true
      const at = 500 + yearAt * perWord + 650
      timers.push(setTimeout(() => setGlitch(true), at))
      timers.push(setTimeout(() => setGlitch(false), at + 240))
    }
    timers.push(setTimeout(() => setOut(true), readEnd + hold))
    timers.push(setTimeout(next, readEnd + hold + FADE_OUT))
    return () => timers.forEach(clearTimeout)
  }, [phase, line, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'leave') return
    const id = setTimeout(finish, reduced ? 200 : 900)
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

  const isPS = LINE_KEYS[line] === 'intro.ps'

  return (
    <section className={`intro intro-${phase}${reduced ? ' is-reduced' : ''}`} aria-labelledby="intro-title">
      <h1 id="intro-title" className="visually-hidden">{t('app.title', lang)}</h1>

      {phase === 'chat' && (
        <div className="ai">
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
                  ) : <span>{reply}</span>}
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
        </div>
      )}

      {phase === 'flash' && <div className="intro-flash" aria-hidden="true" />}

      {(phase === 'story' || phase === 'leave') && (
        <div className="story" ref={storyRef} tabIndex={-1} onClick={next}
          aria-label={t('intro.storyLabel', lang)}>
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

      <button type="button" className="intro-skip" onClick={finish}>{t('intro.skip', lang)}</button>
    </section>
  )
}
