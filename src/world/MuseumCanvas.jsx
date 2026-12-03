// 3D world entry (owner: Youssef, WP3). Data-driven: the room of `currentYear` is built from
// Malak's store (visible events of that year). Nothing here is specific to one year except the
// hidden door in 2026.
import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { useMuseum } from '../state/store.js'
import { field } from '../i18n/index.js'
import { assignSlots, DOORS, isFutureYear } from './layout.js'
import { useCamera } from './cameraStore.js'
import CameraRig from './CameraRig.jsx'
import Exhibit from './Exhibit.jsx'
import { RoomShell, Door } from './RoomShell.jsx'
import WorldHUD from './WorldHUD.jsx'
import './world.css'

export const HIDDEN_ROOM_YEAR = 2026

/** Everything the room and the HUD need for the current year (recomputed when reveals change). */
export function useRoomModel() {
  const year = useMuseum((s) => s.currentYear)
  const revealed = useMuseum((s) => s.revealed)
  const lang = useMuseum((s) => s.settings.lang)
  const { eventsByYear, yearsWithEvents, isVisible, isRevealable } = useMuseum.getState()

  return useMemo(() => {
    const stateOf = (id) => (isRevealable(id) ? 'revealable' : 'shown')
    const visible = eventsByYear(year).filter((e) => isVisible(e.id))
    const { placed, overflow } = assignSlots(visible)
    // Rooms you can walk to = years with at least one visible event (+ the current one).
    const years = yearsWithEvents().filter((y) => y === year || eventsByYear(y).some((e) => isVisible(e.id)))
    const i = years.indexOf(year)
    return {
      year,
      lang,
      future: isFutureYear(year),
      exhibits: placed.map(({ event, slot }) => ({
        event, slot, state: stateOf(event.id),
        title: isRevealable(event.id) ? null : field(event, 'title', lang),
      })),
      overflow,
      prevYear: i > 0 ? years[i - 1] : null,
      nextYear: i >= 0 && i < years.length - 1 ? years[i + 1] : null,
      hasHiddenDoor: year === HIDDEN_ROOM_YEAR,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, revealed, lang])
}

export function useWorldActions(room, { onOpenHiddenRoom } = {}) {
  const reducedMotion = useMuseum((s) => s.settings.reducedMotion)
  const setYear = useMuseum((s) => s.setYear)
  const selectEvent = useMuseum((s) => s.selectEvent)
  const { focusOn, travel } = useCamera.getState()

  return {
    openExhibit: ({ event, slot }) => {
      focusOn({ type: 'exhibit', id: event.id, slotType: slot.type, position: slot.position })
      selectEvent(event.id)
    },
    goToYear: (target, which) => {
      if (target == null) return
      selectEvent(null)
      travel({ doorPosition: DOORS[which].position, onSwitch: () => setYear(target), reducedMotion })
    },
    openHiddenRoom: () => {
      focusOn({ type: 'door', id: 'hidden', position: DOORS.hidden.position })
      setTimeout(() => onOpenHiddenRoom?.(), reducedMotion ? 0 : 900)
    },
  }
}

function Scene({ room, actions, reducedMotion }) {
  const glow = room.future ? '#5fe3ff' : '#f2c14e'
  return (
    <>
      <CameraRig reducedMotion={reducedMotion} />
      <RoomShell future={room.future} reducedMotion={reducedMotion} />
      {room.exhibits.map((ex) => (
        <Exhibit
          key={ex.event.id}
          event={ex.event}
          slot={ex.slot}
          state={ex.state}
          title={ex.title}
          reducedMotion={reducedMotion}
          onActivate={() => actions.openExhibit(ex)}
        />
      ))}
      {room.prevYear != null && (
        <Door id="door-prev" door={DOORS.prev} label={String(room.prevYear)} glowColor={glow} onActivate={() => actions.goToYear(room.prevYear, 'prev')} />
      )}
      {room.nextYear != null && (
        <Door id="door-next" door={DOORS.next} label={String(room.nextYear)} glowColor={room.nextYear > 2026 ? '#5fe3ff' : glow} onActivate={() => actions.goToYear(room.nextYear, 'next')} />
      )}
      {room.hasHiddenDoor && (
        <Door id="door-hidden" door={DOORS.hidden} label="?" glowColor="#c48bff" subtle onActivate={actions.openHiddenRoom} />
      )}
    </>
  )
}

export default function MuseumCanvas({ onOpenHiddenRoom }) {
  const room = useRoomModel()
  const reducedMotion = useMuseum((s) => s.settings.reducedMotion)
  const actions = useWorldActions(room, { onOpenHiddenRoom })

  return (
    <>
      <div className="canvas-wrap" aria-hidden="true">
        <Canvas camera={{ position: [0, 1.75, 5.2], fov: 58 }} dpr={[1, 1.75]} onPointerMissed={() => useCamera.getState().setHovered(null)}>
          <Scene room={room} actions={actions} reducedMotion={reducedMotion} />
        </Canvas>
      </div>
      <WorldHUD room={room} actions={actions} />
    </>
  )
}
