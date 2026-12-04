// Memory mesh entry points (WP20, owner: Malak). Easy to remove: delete the 2 lines that use
// <MemoryMeshCorner /> (App.jsx) and <MemoryMeshIntro /> (Intro.jsx). Also off with ?mesh=0 in the URL.
//  • MemoryMeshCorner: « le plan des souvenirs », a small live plan of the branches around you
//    (current room, or the exhibit you inspect). Open it: the whole mesh, the rest translucent, a
//    time ruler to fly from year to year, a card for the chosen memory, keyboard and list access.
//  • MemoryMeshIntro: the whole mesh drifting behind the intro.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import events from '../../data/events.json'
import edges from '../../data/edges.json'
import { useMuseum } from '../../state/store.js'
import { t, field } from '../../i18n/index.js'
import { requestReveal } from '../ExhibitPanel/betBridge.js'
import { buildMesh, relatedSet, FIRST_YEAR } from './layout.js'
import './MemoryMesh.css'

const MeshScene = lazy(() => import('./MeshScene.jsx'))
const LAST_YEAR = 2046
// Phones get a light pill instead of a live 3D thumbnail (less GPU, no clutter).
const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 640px)').matches
export const meshEnabled = () => { try { return new URLSearchParams(window.location.search).get('mesh') !== '0' } catch { return true } }

function usePrefersStill() {
  const setting = useMuseum((s) => Boolean(s.settings.reducedMotion))
  const [os, setOs] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return undefined
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setOs(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return setting || os
}

/** True when the 3D plan can run here (WebGL + not switched off with ?mesh=0). */
export const meshAvailable = () => webglOk() && meshEnabled()

function webglOk() {
  try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

const firstSentence = (s) => {
  const x = String(s || '')
  const i = x.search(/[.!?](\s|$)/)
  const one = i > 40 ? x.slice(0, i + 1) : x
  return one.length > 170 ? `${one.slice(0, one.lastIndexOf(' ', 165))}…` : one
}

function PlanIcon() {
  return (
    <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" focusable="false">
      <path d="M3 8V3h5M17 12v5h-5M3 3l5.5 5.5M17 17l-5.5-5.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

/** Time ruler: 2006 → 2046, one stop per visible room. Arrow keys move along it. */
function Ruler({ rooms, activeYear, onPick, lang }) {
  const ref = useRef(null)
  const span = LAST_YEAR - FIRST_YEAR
  const pct = (y) => `${((y - FIRST_YEAR) / span) * 100}%`
  const onKey = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const i = Math.max(0, rooms.findIndex((r) => r.year === activeYear))
    const next = rooms[Math.min(rooms.length - 1, Math.max(0, i + (e.key === 'ArrowRight' ? 1 : -1)))]
    if (next) { onPick(next.year); ref.current?.querySelector(`[data-year="${next.year}"]`)?.focus() }
  }
  return (
    <div className="mm-ruler" role="toolbar" aria-label={t('mesh.ruler', lang)} ref={ref} onKeyDown={onKey}>
      <div className="mm-ruler-track" aria-hidden="true">
        <span className="mm-ruler-now" style={{ left: pct(2026) }} />
      </div>
      {[2006, 2016, 2026, 2036, 2046].map((y) => (
        <span key={y} className="mm-ruler-mark" style={{ left: pct(y) }} aria-hidden="true">{y}</span>
      ))}
      {rooms.map((r) => (
        <button key={r.year} type="button" data-year={r.year} className={`mm-stop is-${r.kind}${r.year === activeYear ? ' is-on' : ''}`}
          style={{ left: pct(r.year) }} tabIndex={r.year === (activeYear ?? rooms[0]?.year) ? 0 : -1}
          aria-pressed={r.year === activeYear} aria-label={t(r.kind === 'blur' ? 'mesh.stopBlur' : 'mesh.stop', lang, { year: r.year, n: r.ids.length })}
          onClick={() => onPick(r.year)}>
          <span className="mm-stop-dot" />
          <span className="mm-stop-year" aria-hidden="true">{r.year}</span>
        </button>
      ))}
    </div>
  )
}

export function MemoryMeshCorner({ lang = 'fr', showButton = true }) {
  const [open, setOpen] = useState(false)
  const [openYear, setOpenYear] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [shot, setShot] = useState(null)
  const [listOpen, setListOpen] = useState(false)
  const still = usePrefersStill()
  const year = useMuseum((s) => s.currentYear)
  const inspected = useMuseum((s) => s.selectedEventId)
  const revealed = useMuseum((s) => s.revealed)
  const mesh = useMemo(() => buildMesh(events, edges, revealed, open ? openYear : null), [revealed, open, openYear])
  const btnRef = useRef(null)
  const headRef = useRef(null)
  const shotN = useRef(0)
  const [ok] = useState(webglOk)
  const [phone, setPhone] = useState(isPhone)
  useEffect(() => { const on = () => setPhone(isPhone()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on) }, [])

  // Where we are: the inspected exhibit, else every memory of the current room.
  const focusIds = useMemo(() => (inspected ? [inspected] : events.filter((e) => e.year === year).map((e) => e.id)), [inspected, year])
  const focus = useMemo(() => relatedSet(focusIds, mesh), [focusIds, mesh])
  const byId = useMemo(() => new Map(mesh.memories.map((m) => [m.id, m])), [mesh])
  const selected = selectedId ? byId.get(selectedId) : null

  const fly = (points, distance) => { shotN.current += 1; setShot({ key: `s${shotN.current}`, points, distance }) }
  const close = () => {
    setOpen(false); setOpenYear(null); setSelectedId(null); setShot(null); setListOpen(false)
    requestAnimationFrame(() => (btnRef.current || document.querySelector('.mm-branch-open') || document.querySelector('.topbar-plan'))?.focus())
  }
  const pickRoom = (y) => {
    if (y === openYear) { setOpenYear(null); return }
    setOpenYear(y); setSelectedId(null)
    const r = mesh.rooms.find((x) => x.year === y)
    if (!r) return
    // frame the room with the rooms it is linked to, so you see where its memories come from and lead
    const near = mesh.links.filter((l) => r.ids.includes(l.from) || r.ids.includes(l.to)).flatMap((l) => [l.a, l.b])
    fly([[r.pos[0] - 2, r.pos[1], r.pos[2]], [r.pos[0] + 2, r.pos[1], r.pos[2]], ...near], 1)
  }
  const pickMemory = (m) => {
    setSelectedId(m.id)
    const near = mesh.links.filter((l) => l.from === m.id || l.to === m.id).map((l) => (l.from === m.id ? l.b : l.a))
    fly([m.pos, ...near], near.length ? 0.85 : 2.4)
  }
  // WP24: « spawn » in a room of the branch you are looking at (only rooms with a discovered memory of it)
  const enterRoom = (y) => {
    const st = useMuseum.getState()
    close()
    st.selectEvent(null); st.setYear(y)
  }
  const go = (m) => {
    const st = useMuseum.getState()
    close()
    if (m.state === 'blur') {
      requestReveal(m.id, () => { if (useMuseum.getState().reveal(m.id)) { st.setYear(m.year); st.selectEvent(m.id) } })
      return
    }
    st.setYear(m.year); st.selectEvent(m.id)
  }

  // the exhibit panel's « Ouvrir dans le plan » opens this same plan, centred on that exhibit
  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener('museum:open-plan', onOpen)
    return () => window.removeEventListener('museum:open-plan', onOpen)
  }, [])

  useEffect(() => {
    if (!open) return undefined
    headRef.current?.focus()
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      if (selectedId) setSelectedId(null)
      else if (openYear) setOpenYear(null)
      else close()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, selectedId, openYear]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!ok || !meshEnabled()) return null
  const title = (m) => (m.state === 'blur' ? `${m.year} · ${t('mesh.forgotten', lang)}` : `${m.year} · ${field(m.event, 'title', lang)}`)
  const listed = mesh.memories.filter((m) => focus.has(m.id)).sort((a, b) => a.year - b.year)
  const where = inspected ? field(events.find((e) => e.id === inspected), 'title', lang) : t('mesh.room', lang, { year })

  return (
    <>
      {!inspected && showButton && (
      <button type="button" ref={btnRef} className={`mm-plan${phone ? ' is-pill' : ''}`} onClick={() => setOpen(true)} aria-label={t('mesh.open', lang)}>
        {!phone && (
        <span className="mm-plan-view">
          <Suspense fallback={null}>
            {!open && <MeshScene mesh={mesh} focus={focus} mode="mini" theme="light" still={still} title={title} />}
          </Suspense>
        </span>
        )}
        <span className="mm-plan-foot" aria-hidden="true">
          <span className="mm-plan-name">{t('mesh.tag', lang)}</span>
          <span className="mm-plan-year">{year}</span>
          <PlanIcon />
        </span>
      </button>
      )}

      {open && (
        <div className="mm-full" role="dialog" aria-modal="true" aria-labelledby="mm-title">
          <div className="mm-stage">
            <Suspense fallback={<p className="mm-wait">{t('mesh.loading', lang)}</p>}>
              <MeshScene mesh={mesh} focus={focus} mode="full" theme="light" still={still} openYear={openYear}
                selectedId={selectedId} shot={shot} title={title}
                onPickRoom={pickRoom} onPickMemory={pickMemory} onEmpty={() => setSelectedId(null)} />
            </Suspense>
          </div>

          <header className="mm-head">
            <h2 id="mm-title" tabIndex={-1} ref={headRef}>{t('mesh.title', lang)}</h2>
            <p>{t('mesh.where', lang, { where, n: focus.size })}</p>
          </header>

          <div className="mm-tools">
            <button type="button" onClick={() => { setOpenYear(null); setSelectedId(null); fly(mesh.memories.map((m) => m.pos), 1.1) }}>{t('mesh.all', lang)}</button>
            <button type="button" aria-expanded={listOpen} aria-controls="mm-list" onClick={() => setListOpen((v) => !v)}>{t('mesh.list', lang, { n: listed.length })}</button>
            <button type="button" className="mm-close" onClick={close} aria-label={t('mesh.close', lang)}>×</button>
          </div>

          <ul className="mm-legend" aria-label={t('mesh.legend', lang)}>
            <li className="is-past">{t('mesh.legendPast', lang)}</li>
            <li className="is-future">{t('mesh.legendFuture', lang)}</li>
            <li className="is-blur">{t('mesh.legendBlur', lang)}</li>
          </ul>

          {listOpen && (
            <nav id="mm-list" className="mm-list" aria-label={t('mesh.listLabel', lang)}>
              <ul>
                {listed.map((m) => (
                  <li key={m.id}><button type="button" className={`is-${m.state}`} onClick={() => pickMemory(m)}>{title(m)}</button></li>
                ))}
              </ul>
            </nav>
          )}

          {openYear && !selected && (() => {
            const known = mesh.memories.filter((m) => m.year === openYear && focus.has(m.id) && m.state !== 'blur')
            const lost = mesh.memories.filter((m) => m.year === openYear && focus.has(m.id) && m.state === 'blur').length
            return (
              <article className="mm-card mm-room-card" aria-live="polite">
                <p className="mm-card-meta"><span className="mm-card-year">{openYear}</span><span>{t('mesh.roomCard', lang)}</span></p>
                <h3>{t('mesh.roomTitle', lang, { year: openYear })}</h3>
                {known.length > 0 ? (
                  <>
                    <p>{t('mesh.roomKnown', lang, { n: known.length })}</p>
                    <ul className="mm-room-known">{known.map((m) => <li key={m.id}>{field(m.event, 'title', lang)}</li>)}</ul>
                  </>
                ) : <p>{t(lost ? 'mesh.roomOnlyLost' : 'mesh.roomOffBranch', lang)}</p>}
                <div className="mm-card-actions">
                  {known.length > 0 && openYear !== year && (
                    <button type="button" className="mm-go" onClick={() => enterRoom(openYear)}>{t('mesh.enterRoom', lang, { year: openYear })}</button>
                  )}
                  {openYear === year && <span className="mm-here">{t('mesh.roomHere', lang)}</span>}
                  <button type="button" onClick={() => setOpenYear(null)}>{t('mesh.cardClose', lang)}</button>
                </div>
              </article>
            )
          })()}

          {selected && (
            <article className={`mm-card is-${selected.state}`} aria-live="polite">
              <p className="mm-card-meta">
                <span className="mm-card-year">{selected.year}</span>
                <span>{t(`mesh.state.${selected.state}`, lang)}</span>
              </p>
              <h3>{selected.state === 'blur' ? t('mesh.forgottenTitle', lang) : field(selected.event, 'title', lang)}</h3>
              <p>{selected.state === 'blur' ? t('mesh.forgottenText', lang) : firstSentence(field(selected.event, 'summary', lang))}</p>
              <div className="mm-card-actions">
                <button type="button" className="mm-go" onClick={() => go(selected)}>
                  {t(selected.state === 'blur' ? 'mesh.find' : 'mesh.go', lang)}
                </button>
                <button type="button" onClick={() => setSelectedId(null)}>{t('mesh.cardClose', lang)}</button>
              </div>
            </article>
          )}

          <Ruler rooms={mesh.rooms} activeYear={openYear ?? selected?.year ?? null} onPick={pickRoom} lang={lang} />
          <p className="mm-hint" aria-hidden="true">{t('mesh.hint', lang)}</p>
        </div>
      )}
    </>
  )
}

/**
 * An exhibit's branch in 3D, inside its panel (replaces the 2D branch map; the 2D one stays as the
 * fallback without WebGL). Hover a memory for its name, click to go there, click a « ? » to bet and
 * bring it back. The list under it does the same with keyboard and screen readers.
 */
export function MemoryMeshBranch({ eventId, lang = 'fr', onAnnounce }) {
  const still = usePrefersStill()
  const revealed = useMuseum((s) => s.revealed)
  const mesh = useMemo(() => buildMesh(events, edges, revealed, null), [revealed])
  const focus = useMemo(() => relatedSet([eventId], mesh), [eventId, mesh])
  const items = mesh.memories.filter((m) => focus.has(m.id)).sort((a, b) => a.year - b.year || (a.id === eventId ? -1 : 1))
  const title = (m) => (m.state === 'blur' ? `${m.year} · ${t('mesh.forgotten', lang)}` : `${m.year} · ${field(m.event, 'title', lang)}`)
  const pick = (m) => {
    if (m.id === eventId) return
    const st = useMuseum.getState()
    if (m.state === 'blur') {
      requestReveal(m.id, () => {
        if (useMuseum.getState().reveal(m.id)) onAnnounce?.(t('panel.revealedAnnounce', lang, { year: m.year, title: field(m.event, 'title', lang) }))
      })
      return
    }
    st.setYear(m.year); st.selectEvent(m.id)
  }
  return (
    <div className="mm-branch">
      <div className="mm-branch-view">
        <Suspense fallback={<p className="mm-wait">{t('mesh.loading', lang)}</p>}>
          <MeshScene mesh={mesh} focus={focus} mode="branch" theme="light" still={still} selectedId={eventId}
            title={title} onPickMemory={pick} />
        </Suspense>
        <span className="mm-branch-hint" aria-hidden="true">{t('mesh.branchHint', lang)}</span>
      </div>
      {items.length > 1 ? (
        <ol className="mm-branch-list" aria-label={t('panel.branch', lang)}>
          {items.map((m) => (
            <li key={m.id}>
              <button type="button" className={`is-${m.state}${m.id === eventId ? ' is-here' : ''}`}
                aria-current={m.id === eventId ? 'true' : undefined} onClick={() => pick(m)}>
                {title(m)}{m.id === eventId ? ` — ${t('panel.youAreHere', lang)}` : ''}
              </button>
            </li>
          ))}
        </ol>
      ) : <p className="mm-branch-alone">{t('mesh.alone', lang)}</p>}
      <button type="button" className="mm-branch-open" onClick={() => window.dispatchEvent(new CustomEvent('museum:open-plan'))}>
        {t('mesh.openHere', lang)}
      </button>
    </div>
  )
}

export function MemoryMeshIntro() {
  const still = usePrefersStill()
  const revealed = useMuseum((s) => s.revealed)
  const mesh = useMemo(() => buildMesh(events, edges, revealed, null), [revealed])
  const [ok] = useState(webglOk)
  if (!ok || !meshEnabled()) return null
  return (
    <div className="mm-intro" aria-hidden="true">
      <Suspense fallback={null}><MeshScene mesh={mesh} mode="intro" theme="dark" still={still} title={() => ''} /></Suspense>
    </div>
  )
}
