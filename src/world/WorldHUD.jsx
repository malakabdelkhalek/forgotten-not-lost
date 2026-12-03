// 2D controls over the 3D world (owner: Youssef, WP3). This is also the keyboard / screen-reader
// way to use the 3D room: the canvas itself is aria-hidden; every action exists here as a button.
// Keys: ← → change viewpoint · Esc back · Tab/Enter on the buttons.
import { useEffect } from 'react'
import { useMuseum } from '../state/store.js'
import { t, field } from '../i18n/index.js'
import { useCamera } from './cameraStore.js'
import { DOORS, VIEWPOINTS, visibleFrom } from './layout.js'

const isTyping = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)

export default function WorldHUD({ room, actions }) {
  const { lang } = room
  const viewpointId = useCamera((s) => s.viewpointId)
  const focus = useCamera((s) => s.focus)
  const fade = useCamera((s) => s.fade)
  const travelling = useCamera((s) => s.travelling)
  const hoveredId = useCamera((s) => s.hoveredId)
  const { stepViewpoint, back } = useCamera.getState()
  const selected = useMuseum((s) => (s.selectedEventId ? s.getEvent(s.selectedEventId) : null))
  const selectEvent = useMuseum((s) => s.selectEvent)

  useEffect(() => {
    const onKey = (e) => {
      if (isTyping(document.activeElement)) return
      if (e.key === 'ArrowLeft') { stepViewpoint(-1); e.preventDefault() }
      else if (e.key === 'ArrowRight') { stepViewpoint(1); e.preventDefault() }
      else if (e.key === 'Escape') { back(); selectEvent(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stepViewpoint, back, selectEvent])

  const exhibitLabel = (ex) =>
    ex.state === 'revealable' ? t('world.forgottenMemory', lang, { year: ex.event.year }) : ex.title
  const here = room.exhibits.filter((ex) => visibleFrom(viewpointId, ex.slot.side))
  const doorsHere = [
    room.prevYear != null && visibleFrom(viewpointId, DOORS.prev.side) && { id: 'prev', label: t('world.doorPrev', lang, { year: room.prevYear }), go: () => actions.goToYear(room.prevYear, 'prev') },
    room.nextYear != null && visibleFrom(viewpointId, DOORS.next.side) && { id: 'next', label: t('world.doorNext', lang, { year: room.nextYear }), go: () => actions.goToYear(room.nextYear, 'next') },
    room.hasHiddenDoor && viewpointId === 'right' && { id: 'hidden', label: t('world.doorHidden', lang), go: actions.openHiddenRoom },
  ].filter(Boolean)

  const hovered = hoveredId && room.exhibits.find((ex) => ex.event.id === hoveredId)
  const hoverText = hovered
    ? exhibitLabel(hovered)
    : hoveredId === 'door-prev' ? t('world.doorPrev', lang, { year: room.prevYear })
    : hoveredId === 'door-next' ? t('world.doorNext', lang, { year: room.nextYear })
    : hoveredId === 'door-hidden' ? t('world.doorHidden', lang) : null

  const vpIndex = ['left', 'entrance', 'right'].indexOf(viewpointId)

  return (
    <div className="world-hud">
      <div className="room-title">
        <h1>{t('museum.room', lang, { year: room.year })}</h1>
        {room.future && <span className="badge-future">{t('world.futureBadge', lang)}</span>}
      </div>

      {hoverText && !focus && <div className="hover-label" aria-hidden="true">{hoverText}</div>}

      {focus?.type === 'exhibit' && selected && (
        <div className="focus-caption" role="status" aria-live="polite">
          <span className="focus-year">{selected.year}</span>
          <span>{room.exhibits.find((e) => e.event.id === selected.id)?.state === 'revealable'
            ? t('world.forgottenHint', lang)
            : field(selected, 'title', lang)}</span>
        </div>
      )}

      <nav className="viewpoint-nav" aria-label={t('world.navLabel', lang)}>
        {focus ? (
          <button type="button" onClick={() => { back(); selectEvent(null) }} disabled={travelling}>
            ← {t('world.back', lang)} <kbd>Esc</kbd>
          </button>
        ) : (
          <div className="vp-switch">
            <button type="button" onClick={() => stepViewpoint(-1)} disabled={vpIndex <= 0 || travelling} aria-label={t('world.vpPrev', lang)}>◄</button>
            <span className="vp-name" aria-live="polite">{t(`world.vp.${viewpointId}`, lang)}</span>
            <button type="button" onClick={() => stepViewpoint(1)} disabled={vpIndex >= 2 || travelling} aria-label={t('world.vpNext', lang)}>►</button>
          </div>
        )}

        {!focus && (
          <ul className="here-list" aria-label={t('world.hereLabel', lang)}>
            {here.map((ex) => (
              <li key={ex.event.id}>
                <button type="button" className={ex.state === 'revealable' ? 'is-ghost' : ''} onClick={() => actions.openExhibit(ex)} disabled={travelling}>
                  {exhibitLabel(ex)}
                </button>
              </li>
            ))}
            {doorsHere.map((d) => (
              <li key={d.id}><button type="button" className="is-door" onClick={d.go} disabled={travelling}>{d.label}</button></li>
            ))}
            {here.length === 0 && doorsHere.length === 0 && <li className="muted">{t('world.nothingHere', lang)}</li>}
          </ul>
        )}
        {room.overflow.length > 0 && !focus && (
          <p className="overflow-note">{t('world.overflow', lang, { n: room.overflow.length })}</p>
        )}
      </nav>

      <div className={`fade-overlay${fade ? ' is-on' : ''}`} aria-hidden="true" />
    </div>
  )
}

// Also exported for tests / debugging.
export { VIEWPOINTS }
