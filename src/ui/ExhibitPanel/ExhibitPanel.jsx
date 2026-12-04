// Exhibit panel (owner: Malak, WP5). 2D overlay (React DOM, outside the 3D canvas).
// Opens when useMuseum.selectedEventId is set (Youssef's exhibits call selectEvent(id)).
// Shows the exhibit card + its branch (BranchView). Esc or ✕ closes it and gives focus back.
import { useEffect, useRef, useState } from 'react'
import { useMuseum } from '../../state/store.js'
import { t, field } from '../../i18n/index.js'
import BranchView from './BranchView.jsx'
import DevExhibitPicker from './DevExhibitPicker.jsx'
import DataDetective from '../DataDetective/DataDetective.jsx'
import { displayedResult } from '../DataDetective/detective.js'
import './ExhibitPanel.css'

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

  useEffect(() => { setDetective(false) }, [selectedId])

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
        <BranchView eventId={ev.id} lang={lang} onAnnounce={setAnnounce} />
      </section>

      <p className="visually-hidden" aria-live="polite">{announce}</p>
    </aside>
  )
}
