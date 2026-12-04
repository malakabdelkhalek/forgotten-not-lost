// Mascot "Minute" (WP10, défi CESI Arras « Faire revenir une mascotte d'antan »).
// A small hourglass keeper in the bottom-left corner (top-left on phones). It reacts to real
// museum situations (new room, exhibit opened, memory revealed, copilot in simple mode, inactivity),
// gives useful tips (hidden room in 2026, how to reveal a forgotten memory, accessible mode after
// keyboard-only use) and hosts a copilot chat. Rules: mascotLogic.js. Every choice is a store
// setting, so it is remembered in localStorage with the rest of the settings.
import { useCallback, useEffect, useRef, useState } from 'react'
import { speak, stopSpeaking, canSpeak } from '../../audio/voice.js' // Minute speaks its bubbles out loud
import { useMuseum } from '../../state/store.js'
import { t } from '../../i18n/index.js'
import { askCopilot, eventTitle } from '../../copilot/ask.js'
import MinuteFigure from './MinuteFigure.jsx'
import { decide, shouldReplace, nextKeyboardCount, KEYBOARD_TIP_AFTER, IDLE_AFTER_MS, MAX_LEVEL, clampLevel } from './mascotLogic.js'
import './Mascot.css'

const HIDDEN_ROOM_YEAR = 2026
const MOOD_MS = 4500 // a reaction face lasts this long, then back to idle
const BUBBLE_MS = 9000 // small talk disappears by itself; useful tips stay until closed

const has = (key, lang) => t(key, lang) !== key
// Keep keyboard focus on Minute when it switches between full and minimised.
const focusSoon = (selector) => requestAnimationFrame(() => document.querySelector(selector)?.focus())

// Tiny "tic-tac" with WebAudio, only when sound is on (settings.muted is true by default).
let audioCtx = null
function ticTac() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    const now = audioCtx.currentTime
    ;[0, 0.16].forEach((d, i) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = i ? 660 : 880
      g.gain.setValueAtTime(0.0001, now + d)
      g.gain.exponentialRampToValueAtTime(0.05, now + d + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, now + d + 0.09)
      o.connect(g).connect(audioCtx.destination)
      o.start(now + d)
      o.stop(now + d + 0.1)
    })
  } catch { /* no audio: the bubble text is enough */ }
}

export default function Mascot() {
  const lang = useMuseum((s) => s.settings.lang)
  const level = clampLevel(useMuseum((s) => s.settings.mascotLevel))
  const muted = useMuseum((s) => s.settings.muted !== false)
  const voice = useMuseum((s) => s.settings.voice !== false) && canSpeak()
  const clippy = useMuseum((s) => Boolean(s.settings.mascotClippy))
  const minimised = useMuseum((s) => Boolean(s.settings.mascotMinimised))
  const reducedMotion = useMuseum((s) => Boolean(s.settings.reducedMotion))
  const year = useMuseum((s) => s.currentYear)
  const selectedId = useMuseum((s) => s.selectedEventId)
  const revealedCount = useMuseum((s) => s.revealed.size)
  const setSetting = useMuseum((s) => s.setSetting)

  const [mood, setMood] = useState('idle')
  const [moodTick, setMoodTick] = useState(0)
  const [bubble, setBubble] = useState(null) // { kind, text, useful, action? }
  const [live, setLive] = useState('') // polite announcement (same text as the bubble)
  const [panelOpen, setPanelOpen] = useState(false)

  const lastSpokeAt = useRef(-Infinity)
  const bubbleRef = useRef(null)
  const sleeping = useRef(false)
  const figureRef = useRef(null)

  const showBubble = useCallback((b) => { bubbleRef.current = b; setBubble(b) }, [])

  // Small talk disappears by itself; a reaction face goes back to idle (or sleepy) after a moment.
  useEffect(() => {
    if (!bubble || bubble.useful) return undefined
    const id = setTimeout(() => showBubble(null), BUBBLE_MS)
    return () => clearTimeout(id)
  }, [bubble, showBubble])
  useEffect(() => {
    if (mood === 'idle' || mood === 'sleepy') return undefined
    const id = setTimeout(() => setMood(sleeping.current ? 'sleepy' : 'idle'), MOOD_MS)
    return () => clearTimeout(id)
  }, [mood, moodTick])

  /** React to a situation: face always, bubble if the level/cooldown allow it. */
  const react = useCallback((kind, vars = {}, action = null) => {
    const st = useMuseum.getState().settings
    const d = decide(kind, {
      level: st.mascotLevel, clippy: Boolean(st.mascotClippy), minimised: Boolean(st.mascotMinimised),
      now: Date.now(), lastSpokeAt: lastSpokeAt.current, seen: st.mascotSeen || [],
    })
    if (!d) return
    setMood(d.mood)
    setMoodTick((n) => n + 1) // same mood again → restart its timer
    if (!shouldReplace(bubbleRef.current, d)) return
    const l = st.lang
    const clippyKey = `mascot.clippy.${kind}`
    const text = t(d.clippy && has(clippyKey, l) ? clippyKey : d.textKey, l, vars)
    lastSpokeAt.current = Date.now()
    if (d.useful) setSetting('mascotSeen', [...(st.mascotSeen || []), kind])
    showBubble({ kind, text, useful: d.useful, action })
    setLive(text)
    if (st.muted === false) ticTac()
    if (st.voice !== false && !st.accessibleMode) speak(text, { lang: l, role: 'mascot' }) // no double voice with a screen reader
  }, [setSetting, showBubble])

  // 1. Arrival in the museum: hello.
  useEffect(() => { react('hello') }, [react])

  // 2. New room: hidden room hint in 2026, how-to-reveal the first time a forgotten memory is there.
  const prevYear = useRef(null)
  useEffect(() => {
    if (prevYear.current === year) return
    const first = prevYear.current === null
    prevYear.current = year
    const s = useMuseum.getState()
    const hasGhost = s.eventsByYear(year).some((e) => s.isRevealable(e.id))
    const seen = s.settings.mascotSeen || []
    if (year === HIDDEN_ROOM_YEAR && !seen.includes('hidden')) react('hidden', { wall: t('world.face.left', s.settings.lang).toLowerCase() })
    else if (hasGhost && !seen.includes('ghost')) react('ghost')
    else if (!first) react('year', { year })
  }, [year, react])

  // 3. Exhibit opened.
  useEffect(() => {
    if (!selectedId) return
    const s = useMuseum.getState()
    const ev = s.getEvent(selectedId)
    if (!ev) return
    // First forgotten memory in sight (the exhibit itself, or a pale gem in its branch) → how to reveal it.
    const ghostNear = s.isRevealable(selectedId) || s.childrenOf(selectedId).some((id) => s.isRevealable(id))
    if (ghostNear && !(s.settings.mascotSeen || []).includes('ghost')) react('ghost')
    else react('exhibit', { year: ev.year })
  }, [selectedId, react])

  // 4. A forgotten memory was revealed (count goes up after mount).
  const lastRevealed = useRef(revealedCount)
  useEffect(() => {
    if (revealedCount > lastRevealed.current) react('reveal')
    lastRevealed.current = revealedCount
  }, [revealedCount, react])

  // 5. Inactivity (~60 s) → sleepy; any input wakes Minute up.
  // 6. Keyboard-only use → suggest the accessible mode (once).
  useEffect(() => {
    let lastInput = Date.now()
    let keys = 0
    const wake = () => {
      lastInput = Date.now()
      if (sleeping.current) { sleeping.current = false; setMood('idle') }
    }
    const onPointer = () => { keys = nextKeyboardCount(keys, 'pointer'); wake() }
    const onKey = (e) => {
      wake()
      keys = nextKeyboardCount(keys, e.key)
      const st = useMuseum.getState().settings
      if (keys >= KEYBOARD_TIP_AFTER && !st.accessibleMode && !(st.mascotSeen || []).includes('keyboard')) {
        keys = 0
        react('keyboard', {}, { label: 'mascot.action.accessible', run: () => setSetting('accessibleMode', true) })
      }
    }
    const tick = setInterval(() => {
      if (!sleeping.current && Date.now() - lastInput > IDLE_AFTER_MS) {
        sleeping.current = true
        react('idle')
      }
    }, 5000)
    window.addEventListener('pointerdown', onPointer)
    window.addEventListener('pointermove', wake, { passive: true })
    window.addEventListener('wheel', wake, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      clearInterval(tick)
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('wheel', wake)
      window.removeEventListener('keydown', onKey)
    }
  }, [react, setSetting])

  const closeBubble = () => showBubble(null)
  const closePanel = useCallback(() => { setPanelOpen(false); requestAnimationFrame(() => figureRef.current?.focus()) }, [])

  const still = reducedMotion
  const name = t('mascot.name', lang)

  if (minimised) {
    return (
      <aside className={`mascot is-min${still ? ' is-still' : ''}`} aria-label={t('mascot.label', lang, { name })}>
        <button type="button" className="mascot-mini" onClick={() => { setSetting('mascotMinimised', false); focusSoon('.mascot-figure') }}
          aria-label={t('mascot.restore', lang, { name })} title={t('mascot.restore', lang, { name })}>
          <MinuteFigure mood={mood} year={year} />
        </button>
      </aside>
    )
  }

  return (
    <aside className={`mascot mood-${mood}${still ? ' is-still' : ''}${clippy ? ' is-clippy' : ''}`} aria-label={t('mascot.label', lang, { name })}>
      <p className="visually-hidden" aria-live="polite">{live}</p>

      <div className="mascot-row">
        <button type="button" ref={figureRef} className="mascot-figure" aria-expanded={panelOpen} aria-controls="mascot-panel"
          onClick={() => setPanelOpen((o) => !o)} title={t('mascot.openHint', lang, { name })}
          aria-label={t(panelOpen ? 'mascot.closePanel' : 'mascot.openPanel', lang, { name })}>
          <MinuteFigure mood={mood} year={year} />
        </button>
        <div className="mascot-quick">
          <button type="button" className="mascot-icon" onClick={() => { if (voice) stopSpeaking(); setSetting('voice', !voice) }} aria-pressed={voice}
            aria-label={t(voice ? 'mascot.voiceOff' : 'mascot.voiceOn', lang, { name })} title={t(voice ? 'mascot.voiceOff' : 'mascot.voiceOn', lang, { name })}>
            <span aria-hidden="true">{voice ? '🔊' : '🔇'}</span>
          </button>
          <button type="button" className="mascot-icon" onClick={() => { setPanelOpen(false); setSetting('mascotMinimised', true); focusSoon('.mascot-mini') }}
            aria-label={t('mascot.minimise', lang, { name })} title={t('mascot.minimise', lang, { name })}>
            <span aria-hidden="true">–</span>
          </button>
        </div>
      </div>

      {bubble && !panelOpen && (
        <div className={`mascot-bubble${bubble.useful ? ' is-tip' : ''}`}>
          {bubble.useful && <p className="mascot-tip-label">{t('mascot.tip', lang)}</p>}
          <p className="mascot-bubble-text">{bubble.text}</p>
          <div className="mascot-bubble-actions">
            {bubble.action && (
              <button type="button" onClick={() => { bubble.action.run(); closeBubble() }}>{t(bubble.action.label, lang)}</button>
            )}
            <button type="button" onClick={closeBubble}>{t('mascot.dismiss', lang)}</button>
          </div>
        </div>
      )}

      {panelOpen && <MascotPanel lang={lang} name={name} onClose={closePanel} react={react} level={level} clippy={clippy} muted={muted} />}
    </aside>
  )
}

const LEVEL_KEYS = ['mascot.level.0', 'mascot.level.1', 'mascot.level.2', 'mascot.level.3', 'mascot.level.4']

function MascotPanel({ lang, name, onClose, react, level, clippy, muted }) {
  const currentId = useMuseum((s) => s.selectedEventId)
  const setSetting = useMuseum((s) => s.setSetting)
  const voiceOn = useMuseum((s) => s.settings.voice !== false)
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState(null)
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  async function ask(q) {
    const text = (q ?? question).trim()
    if (!text || busy) return
    setQuestion(text)
    setBusy(true)
    setReply(null)
    react('asking')
    const r = await askCopilot({ question: text, lang, currentId })
    setReply(r)
    setBusy(false)
    if (r) react(r.degraded ? 'degraded' : r.uncertain ? 'uncertain' : 'answered')
    const st = useMuseum.getState().settings // the answer is read after the reaction, so it is not cut off
    if (r?.answer && st.voice !== false && !st.accessibleMode) speak(r.answer, { lang, role: 'mascot' })
  }

  const kind = reply ? (reply.degraded ? 'simple' : reply.aiCalls > 0 ? 'ai' : 'guard') : null

  return (
    <div className="mascot-panel" id="mascot-panel" role="dialog" aria-modal="false" aria-labelledby="mascot-panel-title">
      <div className="mascot-panel-head">
        <h2 id="mascot-panel-title">{t('mascot.chatTitle', lang, { name })}</h2>
        <button type="button" className="mascot-icon" onClick={onClose} aria-label={t('mascot.closePanel', lang, { name })}>✕</button>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask() }}>
        <label htmlFor="mascot-q" className="visually-hidden">{t('mascot.askLabel', lang)}</label>
        {currentId && <p className="mascot-context">{t('copilot.try.context', lang, { title: eventTitle(currentId, lang) })}</p>}
        <div className="mascot-ask">
          <input id="mascot-q" ref={inputRef} value={question} maxLength={300} autoComplete="off"
            placeholder={t('mascot.askPlaceholder', lang)} onChange={(e) => setQuestion(e.target.value)} />
          <button type="submit" disabled={busy || !question.trim()}>{t('copilot.try.send', lang)}</button>
        </div>
      </form>

      <div className="mascot-answer" aria-live="polite" aria-busy={busy}>
        {busy && <p>{t('copilot.try.thinking', lang)}</p>}
        {reply && (
          <>
            <p className="mascot-badges">
              <span className={`mascot-badge is-${kind}`}>{t(`copilot.badge.${kind}`, lang)}</span>
              {reply.uncertain && <span className="mascot-badge is-unsure">{t('copilot.badge.unsure', lang)}</span>}
            </p>
            <p className="mascot-answer-text">{reply.answer}</p>
            {reply.sources?.length > 0 && (
              <>
                <p className="mascot-sources-h">{t('copilot.sources', lang)}</p>
                <ul className="mascot-sources">{reply.sources.map((id) => <li key={id}>{eventTitle(id, lang)}</li>)}</ul>
              </>
            )}
          </>
        )}
      </div>

      <fieldset className="mascot-settings">
        <legend>{t('mascot.settings', lang)}</legend>
        <label htmlFor="mascot-level">{t('mascot.levelLabel', lang)} <strong>{t(LEVEL_KEYS[level], lang)}</strong></label>
        <div className="mascot-range">
          <span aria-hidden="true">{t('mascot.level.min', lang)}</span>
          <input id="mascot-level" type="range" min="0" max={MAX_LEVEL} step="1" value={level}
            aria-valuetext={t(LEVEL_KEYS[level], lang)} disabled={clippy}
            onChange={(e) => setSetting('mascotLevel', Number(e.target.value))} />
          <span aria-hidden="true">{t('mascot.level.max', lang)}</span>
        </div>
        {canSpeak() && (
          <label className="mascot-check">
            <input type="checkbox" checked={voiceOn}
              onChange={(e) => { if (!e.target.checked) stopSpeaking(); setSetting('voice', e.target.checked) }} />
            {t('mascot.voice', lang, { name })}
          </label>
        )}
        <label className="mascot-check">
          <input type="checkbox" checked={!muted} onChange={(e) => setSetting('muted', !e.target.checked)} />
          {t('mascot.sound', lang)}
        </label>
        <label className="mascot-check">
          <input type="checkbox" checked={clippy} onChange={(e) => setSetting('mascotClippy', e.target.checked)} />
          {t('mascot.clippyMode', lang)}
        </label>
        <p className="mascot-note">{t('mascot.remembered', lang)}</p>
      </fieldset>
    </div>
  )
}
