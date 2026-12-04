// Exhibit panel (owner: Malak, WP5). 2D overlay (React DOM, outside the 3D canvas).
// Opens when useMuseum.selectedEventId is set (Youssef's exhibits call selectEvent(id)).
// Shows the exhibit card + its branch (BranchView). Esc or ✕ closes it and gives focus back.
import { useEffect, useRef, useState } from 'react'
import { useMuseum } from '../../state/store.js'
import { t, field } from '../../i18n/index.js'
import BranchView from './BranchView.jsx' // 2D fallback (no WebGL / ?mesh=0)
import { MemoryMeshBranch, meshAvailable } from '../MemoryMesh/MemoryMesh.jsx' // WP22: the branch in 3D
import DevExhibitPicker from './DevExhibitPicker.jsx'
import DataDetective from '../DataDetective/DataDetective.jsx'
import { displayedResult } from '../DataDetective/detective.js'
import { askCopilot, eventTitle } from '../../copilot/ask.js'
import './ExhibitPanel.css'

// WP9c: answers already given in this visit (same exhibit + language + what is revealed) → 0 new AI call.
const whyCache = new Map()

const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }

export default function ExhibitPanel({ lang: langProp }) {
  const selectedId = useMuseum((s) => s.selectedEventId)
  const storeLang = useMuseum((s) => s.settings.lang)
  const lang = langProp || storeLang || 'fr'
  const ev = useMuseum((s) => (s.selectedEventId ? s.getEvent(s.selectedEventId) : null))
  const selectEvent = useMuseum((s) => s.selectEvent)

  const headingRef = useRef(null)
  const returnFocusRef = useRef(null)
  const [announce, setAnnounce] = useState('')
  const [detective, setDetective] = useState(false)
  const [why, setWhy] = useState({ busy: false, reply: null })   // WP9c: copilot answer for this exhibit
  const decisionLog = useMuseum((s) => s.decisionLog)
  const detectiveBtnRef = useRef(null)

  // Remember who had focus when the panel opened; focus the title on every new exhibit.
  useEffect(() => {
    if (!selectedId) return
    if (!returnFocusRef.current && document.activeElement && document.activeElement !== document.body) {
      returnFocusRef.current = document.activeElement
    }
    headingRef.current?.focus()
  }, [selectedId])

  const close = () => {
    selectEvent(null)
    const back = returnFocusRef.current
    returnFocusRef.current = null
    if (back && document.contains(back)) back.focus()
  }

  useEffect(() => { setDetective(false); setWhy({ busy: false, reply: null }) }, [selectedId])

  useEffect(() => {
    if (!selectedId || detective) return
    const onKey = (e) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!ev) return <DevExhibitPicker lang={lang} />

  const range = Array.isArray(ev.year_range) ? ev.year_range : null
  const shown = ev.fictional ? displayedResult(ev.id, decisionLog) : null
  const closeDetective = () => { setDetective(false); requestAnimationFrame(() => detectiveBtnRef.current?.focus()) }

  return (
    <aside className="exhibit-panel" role="dialog" aria-modal="false" aria-labelledby="exhibit-title">
      <header className="exhibit-head">
        <span className="exhibit-year">{ev.year}</span>
        <span className="exhibit-kind">{t(`kind.${ev.kind}`, lang)}</span>
        <button type="button" className="exhibit-close" onClick={close} aria-label={t('panel.close', lang)}>✕</button>
      </header>

      <h2 id="exhibit-title" ref={headingRef} tabIndex={-1} className="exhibit-title">{field(ev, 'title', lang)}</h2>

      {ev.fictional && (
        <p className="exhibit-fiction">
          <span className="fiction-badge">{t('panel.fiction', lang)}</span>
          {range && <span className="fiction-range">{t('panel.estimated', lang, { min: range[0], max: range[1] })}</span>}
          {shown?.year !== ev.year && shown && <span className="dd-corrected">{t('dd.corrected', lang, { year: shown.year })}</span>}
        </p>
      )}
      {ev.fictional && (
        <button type="button" className="dd-open" ref={detectiveBtnRef} onClick={() => setDetective(true)}>{t('dd.open', lang)}</button>
      )}
      {detective && <DataDetective eventId={ev.id} lang={lang} onClose={closeDetective} />}

      <p className="exhibit-summary">{field(ev, 'summary', lang)}</p>

      {/* WP9c: the copilot's one need, right on the exhibit */}
      <div className="exhibit-why">
        <button type="button" className="why-btn" disabled={why.busy} onClick={async () => {
          const id = ev.id
          const key = `${id}|${lang}|${[...useMuseum.getState().revealed].sort().join(',')}`
          if (whyCache.has(key)) { setWhy({ busy: false, reply: { ...whyCache.get(key), cached: true } }); return }
          setWhy({ busy: true, reply: null })
          const reply = await askCopilot({ question: t('copilot.panelQuestion', lang, { title: field(ev, 'title', lang) }), lang, currentId: id })
          if (reply && reply.reason !== 'rate-limit') whyCache.set(key, reply)
          if (useMuseum.getState().selectedEventId === id) setWhy({ busy: false, reply })
        }}>{t('copilot.panelAsk', lang)}</button>
        <div className="why-answer" aria-live="polite" aria-busy={why.busy}>
          {why.busy && <p className="why-muted">{t('copilot.try.thinking', lang)}</p>}
          {why.reply && (
            <>
              <p className="why-badges">
                <span className="why-badge">{t(why.reply.degraded ? 'copilot.badge.simple' : why.reply.aiCalls > 0 ? 'copilot.badge.ai' : 'copilot.badge.guard', lang)}</span>
                {why.reply.uncertain && <span className="why-badge why-unsure">{t('copilot.badge.unsure', lang)}</span>}
                <span className="why-badge why-calls">{why.reply.cached ? t('copilot.panelCached', lang) : t('copilot.badge.calls', lang, { n: why.reply.aiCalls ?? 0 })}</span>
              </p>
              <p>{why.reply.answer}</p>
              {why.reply.sources?.filter((s) => s !== ev.id).length > 0 && (
                <div className="why-sources">
                  <span className="why-muted">{t('copilot.panelGoTo', lang)}</span>
                  {why.reply.sources.filter((s) => s !== ev.id).map((s) => (
                    <button key={s} type="button" className="why-link" onClick={() => { const st = useMuseum.getState(); const e2 = st.getEvent(s); if (e2) st.setYear(e2.year); selectEvent(s) }}>{eventTitle(s, lang)}</button>
                  ))}
                </div>
              )}
              <button type="button" className="why-how" onClick={() => window.dispatchEvent(new CustomEvent('museum:open-page', { detail: 'copilot' }))}>{t('copilot.panelHow', lang)}</button>
            </>
          )}
        </div>
      </div>

      {ev.sources?.length > 0 && (
        <p className="exhibit-sources">
          <span>{t('panel.sources', lang)} </span>
          {ev.sources.map((src, i) => (
            <span key={src}>
              {i > 0 && ' · '}
              <a href={src} target="_blank" rel="noopener noreferrer">{hostOf(src)}</a>
            </span>
          ))}
        </p>
      )}

      <section className="exhibit-branch" aria-labelledby="branch-title">
        <h3 id="branch-title">{t('panel.branch', lang)}</h3>
        {meshAvailable()
          ? <MemoryMeshBranch eventId={ev.id} lang={lang} onAnnounce={setAnnounce} />
          : <BranchView eventId={ev.id} lang={lang} onAnnounce={setAnnounce} />}
      </section>

      <p className="visually-hidden" aria-live="polite">{announce}</p>
    </aside>
  )
}
