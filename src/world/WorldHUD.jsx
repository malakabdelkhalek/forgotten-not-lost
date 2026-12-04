// 2D controls over the 3D world (owner: Youssef, WP3). This is also the keyboard / screen-reader
// way to use the 3D room: the canvas itself is aria-hidden; every action exists here as a button.
// Keys: ← → turn · Esc back · Tab/Enter on the buttons.
import { useEffect } from 'react'
import { useMuseum } from '../state/store.js'
import { t, field } from '../i18n/index.js'
import { useCamera } from './cameraStore.js'
import { DOORS } from './layout.js'
import { shownEventYear, shownNextYear } from './glitches.js'

const isTyping = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)

export default function WorldHUD({ room, actions }) {
  const { lang } = room
  const facing = useCamera((s) => s.facing)
  const focus = useCamera((s) => s.focus)
  const fade = useCamera((s) => s.fade)
  const travelling = useCamera((s) => s.travelling)
  const hoveredId = useCamera((s) => s.hoveredId)
  const { turn, back } = useCamera.getState()
  const selectedId = useMuseum((s) => s.selectedEventId)
  const selectEvent = useMuseum((s) => s.selectEvent)

  useEffect(() => {
    const onKey = (e) => {
      // Skip keys another control already used (e.g. ← → inside the year corridor) and the accessible text view.
      if (e.defaultPrevented || useMuseum.getState().settings.accessibleMode) return
      if (isTyping(document.activeElement) || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'ArrowLeft') { turn(-1); e.preventDefault() }
      else if (e.key === 'ArrowRight') { turn(1); e.preventDefault() }
      else if (e.key === 'Escape') { back(); selectEvent(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [turn, back, selectEvent])

  // The exhibit panel was closed (✕ / Esc): step back from the exhibit too.
  useEffect(() => {
    if (focus && !selectedId) back()
  }, [focus, selectedId, back])

  const exhibitLabel = (ex) =>
    ex.state === 'revealable' ? t('world.forgottenMemory', lang, { year: ex.event.year }) : ex.title
  const here = room.exhibits.filter((ex) => ex.slot.wall === facing)

  const doorsHere = []
  if (facing === DOORS.next.wall) {
    doorsHere.push(room.nextYear != null
      ? { id: 'next', label: t('world.doorNext', lang, { year: room.nextYear }), go: () => actions.goToYear('next') }
      : { id: 'last', note: t('world.doorLast', lang, { year: room.year }) })
  }
  if (facing === DOORS.prev.wall) {
    doorsHere.push(room.prevYear != null
      ? { id: 'prev', label: t('world.doorPrev', lang, { year: room.prevYear }), go: () => actions.goToYear('prev') }
      : { id: 'first', note: t('world.doorFirst', lang, { year: room.year }) })
  }
  if (room.hasSecret && facing === DOORS.secret.wall) {
    doorsHere.push({ id: 'secret', label: t('world.doorHidden', lang), go: actions.openHiddenRoom })
  }

  const hovered = hoveredId && room.exhibits.find((ex) => ex.event.id === hoveredId)
  const hoverText = hovered
    ? exhibitLabel(hovered)
    : hoveredId === 'door-prev' ? t('world.doorPrev', lang, { year: room.prevYear })
    : hoveredId === 'door-next' ? t('world.doorNext', lang, { year: shownNextYear(room.year, room.nextYear) }) // WP14 anomaly
    : hoveredId === 'door-secret' ? t('world.doorHidden', lang) : null

  const focusedEx = focus && room.exhibits.find((e) => e.event.id === focus.id)

  return (
    <div className="world-hud">
      <div className="room-title">
        <h1>{t('museum.room', lang, { year: room.year })}</h1>
        {room.future && <span className="badge-future">{t('world.futureBadge', lang)}</span>}
      </div>

      {hoverText && !focus && <div className="hover-label" aria-hidden="true">{hoverText}</div>}

      {focusedEx && (
        <div className="focus-caption" role="status" aria-live="polite">
          <span className="focus-year">{shownEventYear(focusedEx.event) /* WP14 anomaly */}</span>
          <span>{focusedEx.state === 'revealable' ? t('world.forgottenHint', lang) : field(focusedEx.event, 'title', lang)}</span>
        </div>
      )}

      <nav className="viewpoint-nav" aria-label={t('world.navLabel', lang)}>
        {focus ? (
          <button type="button" onClick={() => { back(); selectEvent(null) }} disabled={travelling}>
            ← {t('world.back', lang)} <kbd>Esc</kbd>
          </button>
        ) : (
          <div className="vp-switch">
            <button type="button" onClick={() => turn(-1)} disabled={travelling} aria-label={t('world.turnLeft', lang)} title={t('world.turnLeft', lang)}>⟲</button>
            <span className="vp-name" aria-live="polite">{t(`world.face.${facing}`, lang)}</span>
            <button type="button" onClick={() => turn(1)} disabled={travelling} aria-label={t('world.turnRight', lang)} title={t('world.turnRight', lang)}>⟳</button>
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
              <li key={d.id}>
                {d.note
                  ? <span className="muted">{d.note}</span>
                  : <button type="button" className={`is-door${d.id === 'secret' ? ' is-secret' : ''}`} onClick={d.go} disabled={travelling}>{d.label}</button>}
              </li>
            ))}
            {here.length === 0 && doorsHere.length === 0 && <li className="muted">{t('world.nothingHere', lang)}</li>}
          </ul>
        )}
        {room.overflow.length > 0 && !focus && facing === 'front' && (
          <p className="overflow-note">{t('world.overflow', lang, { n: room.overflow.length })}</p>
        )}
      </nav>

      <div className={`fade-overlay${fade ? ' is-on' : ''}`} aria-hidden="true" />
    </div>
  )
}
