// 3D world entry (owner: Youssef, WP3). Data-driven: the room of `currentYear` is built from
// Malak's store (visible events of that year). Nothing here is specific to one year except the
// secret panel (hidden room) in 2026.
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { NeutralToneMapping } from 'three'
import { useMuseum } from '../state/store.js'
import { field } from '../i18n/index.js'
import { assignSlots, isFutureYear, VIEWPOINTS } from './layout.js'
import { useCamera } from './cameraStore.js'
import CameraRig from './CameraRig.jsx'
import Exhibit from './Exhibit.jsx'
import Room from './Room.jsx'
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
    const visible = eventsByYear(year).filter((e) => isVisible(e.id))
    const { placed, overflow } = assignSlots(visible)
    // Rooms you can walk to = years with at least one visible event (+ the current one).
    const years = yearsWithEvents().filter((y) => y === year || eventsByYear(y).some((e) => isVisible(e.id)))
    const i = years.indexOf(year)
    const nextYear = i >= 0 && i < years.length - 1 ? years[i + 1] : null
    return {
      year,
      lang,
      future: isFutureYear(year),
      exhibits: placed.map(({ event, slot }) => ({
        event, slot,
        state: isRevealable(event.id) ? 'revealable' : 'shown',
        title: isRevealable(event.id) ? null : field(event, 'title', lang),
      })),
      overflow,
      prevYear: i > 0 ? years[i - 1] : null,
      nextYear,
      nextFuture: nextYear != null && isFutureYear(nextYear),
      hasSecret: year === HIDDEN_ROOM_YEAR,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, revealed, lang])
}

export function useWorldActions(room, { onOpenHiddenRoom } = {}) {
  const reducedMotion = useMuseum((s) => s.settings.reducedMotion)
  const setYear = useMuseum((s) => s.setYear)
  const selectEvent = useMuseum((s) => s.selectEvent)
  const { focusOn, travel, openSecret } = useCamera.getState()

  const goToYear = (which) => {
    const target = which === 'next' ? room.nextYear : room.prevYear
    if (target == null) return
    selectEvent(null)
    travel({ which, onSwitch: () => setYear(target), reducedMotion })
  }
  return {
    openExhibit: ({ event, slot }) => {
      focusOn(event.id, slot)
      selectEvent(event.id)
    },
    goToYear,
    openHiddenRoom: () => openSecret({ onOpen: () => onOpenHiddenRoom?.(), reducedMotion }),
    onDoor: (part) => (part === 'secret' ? openSecret({ onOpen: () => onOpenHiddenRoom?.(), reducedMotion }) : goToYear(part)),
  }
}

function Scene({ room, actions, reducedMotion }) {
  return (
    <>
      <CameraRig reducedMotion={reducedMotion} />
      <Room
        future={room.future} nextFuture={room.nextFuture}
        hasPrev={room.prevYear != null} hasNext={room.nextYear != null} hasSecret={room.hasSecret}
        onDoor={actions.onDoor} reducedMotion={reducedMotion}
      />
      {room.exhibits.map((ex) => (
        <Exhibit
          key={ex.event.id}
          event={ex.event}
          slot={ex.slot}
          state={ex.state}
          title={ex.title}
          reducedMotion={reducedMotion}
          future={room.future}
          onActivate={() => actions.openExhibit(ex)}
        />
      ))}
    </>
  )
}

export default function MuseumCanvas({ onOpenHiddenRoom, hiddenRoomOpen }) {
  const room = useRoomModel()
  const reducedMotion = useMuseum((s) => s.settings.reducedMotion)
  const actions = useWorldActions(room, { onOpenHiddenRoom })
  const start = VIEWPOINTS.front

  // The hidden room was closed: the secret panel slides back and the camera returns to the wall.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !hiddenRoomOpen) useCamera.getState().closeSecret()
    wasOpen.current = !!hiddenRoomOpen
  }, [hiddenRoomOpen])

  // Year changed by something other than a door (branch map, year corridor…): follow it.
  const lastYear = useRef(room.year)
  useEffect(() => {
    if (lastYear.current === room.year) return
    lastYear.current = room.year
    const selected = useMuseum.getState().selectedEventId
    const ex = room.exhibits.find((e) => e.event.id === selected)
    useCamera.getState().arriveFromJump(ex ? { id: ex.event.id, slot: ex.slot } : {}, reducedMotion)
  }, [room, reducedMotion])

  return (
    <>
      <div className="canvas-wrap" aria-hidden="true">
        <Canvas
          camera={{ position: start.position, fov: start.fov, near: 0.1, far: 80 }}
          dpr={[1, 1.75]}
          shadows
          gl={{ antialias: true }}
          onCreated={({ gl }) => { gl.toneMapping = NeutralToneMapping }} // keeps the gallery whites white (ACES greys them)
          onPointerMissed={() => useCamera.getState().setHovered(null)}
        >
          <Suspense fallback={null}>
            <Scene room={room} actions={actions} reducedMotion={reducedMotion} />
          </Suspense>
        </Canvas>
      </div>
      <WorldHUD room={room} actions={actions} />
    </>
  )
}
