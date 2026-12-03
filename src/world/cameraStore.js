// Camera & room-navigation state of the 3D world (owner: Youssef, WP3).
// Kept separate from Malak's museum store: this is view state only, never persisted.
import { create } from 'zustand'
import { ARRIVALS, DOORS, FACINGS, VIEWPOINTS, focusPoseFor } from './layout.js'

export const FADE_MS = 520
const WALK_MS = 1150 // walking towards an open door before the fade starts

export const useCamera = create((set, get) => ({
  facing: 'front', // which wall you face: front | right | back | left
  focus: null, // { id, slot } when looking closely at an exhibit
  pose: VIEWPOINTS.front, // where the camera is going: { position, target, fov }
  snapToken: 0, // incremented to make the rig jump to `arrival` (new room) before gliding in
  arrival: null,
  fade: false, // black overlay on/off (room changes)
  travelling: false,
  openDoor: null, // node name of the door (or secret panel) currently opening
  hoveredId: null, // exhibit/door under the pointer (HUD shows its name)
  setHovered: (id) => set({ hoveredId: id }),

  face: (facing) => {
    if (get().travelling) return
    set({ facing, focus: null, pose: VIEWPOINTS[facing] })
  },
  /** dir = +1 turn right, -1 turn left (wraps around). */
  turn: (dir) => {
    const i = FACINGS.indexOf(get().facing)
    get().face(FACINGS[(i + dir + FACINGS.length) % FACINGS.length])
  },
  focusOn: (id, slot) => {
    if (get().travelling) return
    set({ focus: { id, slot }, pose: focusPoseFor(slot) })
  },
  back: () => {
    if (get().travelling || !get().focus) return
    set({ focus: null, pose: VIEWPOINTS[get().facing] })
  },

  /**
   * Cinematic room change: the doors swing open, you walk towards them, fade to black, the year changes,
   * you appear just inside the other room's door and glide to your spot while the picture fades back in.
   * which = 'next' | 'prev'.
   */
  travel: ({ which, onSwitch, reducedMotion }) => {
    if (get().travelling) return
    const arrive = ARRIVALS[which]
    const switchRoom = () => {
      onSwitch()
      set({
        facing: arrive.facing, focus: null, openDoor: null,
        arrival: reducedMotion ? VIEWPOINTS[arrive.facing] : arrive.from,
        snapToken: get().snapToken + 1, pose: VIEWPOINTS[arrive.facing],
      })
      setTimeout(() => set({ fade: false, travelling: false }), reducedMotion ? 60 : 140)
    }
    if (reducedMotion) {
      set({ travelling: true, fade: true })
      setTimeout(switchRoom, 160)
      return
    }
    set({ travelling: true, focus: null, openDoor: DOORS[which].node, pose: DOORS[which].approach })
    setTimeout(() => set({ fade: true }), WALK_MS)
    setTimeout(switchRoom, WALK_MS + FADE_MS)
  },

  /** 2026 only: the secret panel sinks into the wall, you step closer, then `onOpen` shows the hidden room. */
  openSecret: ({ onOpen, reducedMotion }) => {
    if (get().travelling) return
    set({ openDoor: DOORS.secret.node, focus: null, pose: DOORS.secret.approach })
    setTimeout(onOpen, reducedMotion ? 0 : 1300)
  },
  closeSecret: () => set({ openDoor: null, pose: VIEWPOINTS[get().facing] }),

  /** The year changed without walking through a door (e.g. a jump from the branch map): enter the new room
   *  through its back door and, if an exhibit is selected there, glide straight to it. */
  arriveFromJump: ({ id, slot } = {}, reducedMotion) => {
    if (get().travelling) return
    const facing = slot ? slot.wall : 'front'
    set({
      facing, openDoor: null,
      focus: slot ? { id, slot } : null,
      arrival: reducedMotion ? null : ARRIVALS.next.from,
      snapToken: get().snapToken + 1,
      pose: slot ? focusPoseFor(slot) : VIEWPOINTS.front,
    })
  },
}))
