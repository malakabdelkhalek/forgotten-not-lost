// Camera & room-navigation state of the 3D world (owner: Youssef, WP3).
// Kept separate from Malak's museum store: this is view state only, never persisted.
import { create } from 'zustand'
import { VIEWPOINTS, focusPoseFor } from './layout.js'

const vp = (id) => VIEWPOINTS.find((v) => v.id === id) || VIEWPOINTS[0]
export const FADE_MS = 520

export const useCamera = create((set, get) => ({
  viewpointId: 'entrance',
  focus: null, // { type: 'exhibit' | 'door', id, slotType, position }
  pose: vp('entrance'), // where the camera is going: { position, target, fov }
  snapToken: 0, // incremented to make the rig jump instantly (with a fade) instead of gliding
  arrival: null, // pose the camera starts from when entering a room (pushed back, then glides in)
  fade: false, // black overlay on/off (room changes)
  travelling: false,
  hoveredId: null, // exhibit/door under the pointer (HUD shows its name)
  setHovered: (id) => set({ hoveredId: id }),

  goViewpoint: (id) => {
    if (get().travelling) return
    set({ viewpointId: id, focus: null, pose: vp(id) })
  },
  stepViewpoint: (dir) => {
    const ids = VIEWPOINTS.map((v) => v.id) // entrance, left, right
    const order = ['left', 'entrance', 'right']
    const i = order.indexOf(get().viewpointId)
    const next = order[Math.max(0, Math.min(order.length - 1, i + dir))]
    if (ids.includes(next)) get().goViewpoint(next)
  },
  focusOn: ({ type, id, slotType, position }) => {
    if (get().travelling) return
    set({ focus: { type, id, slotType, position }, pose: focusPoseFor(position, type === 'door' ? 'door' : slotType) })
  },
  back: () => {
    if (get().travelling) return
    if (get().focus) set({ focus: null, pose: vp(get().viewpointId) })
    else if (get().viewpointId !== 'entrance') get().goViewpoint('entrance')
  },

  /**
   * Cinematic room change: glide to the door, fade to black, switch year,
   * start slightly behind the entrance and glide in while fading back.
   */
  travel: ({ doorPosition, onSwitch, reducedMotion }) => {
    if (get().travelling) return
    const enter = vp('entrance')
    const arrival = { ...enter, position: [enter.position[0], enter.position[1] + 0.15, enter.position[2] + 1.6], fov: enter.fov + 6 }
    const switchRoom = () => {
      onSwitch()
      set({ viewpointId: 'entrance', focus: null, arrival, snapToken: get().snapToken + 1, pose: enter })
      setTimeout(() => set({ fade: false, travelling: false }), reducedMotion ? 60 : 120)
    }
    if (reducedMotion) {
      set({ travelling: true, fade: true })
      setTimeout(switchRoom, 200)
      return
    }
    set({ travelling: true, focus: { type: 'door' }, pose: focusPoseFor(doorPosition, 'door') })
    setTimeout(() => set({ fade: true }), 700)
    setTimeout(switchRoom, 700 + FADE_MS)
  },

  resetForNewRoom: () => set({ viewpointId: 'entrance', focus: null, pose: vp('entrance') }),
}))
