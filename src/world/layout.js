// Room layout (owner: Youssef, WP3). One reusable room shell with fixed slots.
// Units: metres. Room: 12 wide (x: -6..6), 10 deep (z: -5..5), 5 high. Visitor enters at z = +5.
//
//            [W1 frame]   [W2 frame]   [W3 frame]        back wall (z = -5)
//   ◄ prev                                        next ►  side walls (x = ±6)
//            (F1 stand)   (F2 stand)   (F3 stand)
//                         ENTRANCE viewpoint
import { LAST_PAST_YEAR } from '../state/graph.js'

export const ROOM = { width: 12, depth: 10, height: 5 }

// `kind` decides which kind of spot an event uses (its own custom object sits on it).
export const WALL_KINDS = new Set(['discovery', 'crisis']) // frame / cracked plaque on the wall
export const FLOOR_KINDS = new Set(['invention', 'human']) // pedestal / statue base on the floor

export const SLOTS = [
  { id: 'W1', type: 'wall', position: [-3.6, 2.1, -4.92], side: 'left' },
  { id: 'W2', type: 'wall', position: [0, 2.1, -4.92], side: 'center' },
  { id: 'W3', type: 'wall', position: [3.6, 2.1, -4.92], side: 'right' },
  { id: 'F1', type: 'floor', position: [-3.2, 0, -1.6], side: 'left' },
  { id: 'F2', type: 'floor', position: [0, 0, -2.2], side: 'center' },
  { id: 'F3', type: 'floor', position: [3.2, 0, -1.6], side: 'right' },
]
export const MAX_EXHIBITS = SLOTS.length

export const DOORS = {
  prev: { position: [-5.95, 1.15, -0.6], rotationY: Math.PI / 2, side: 'left' },
  next: { position: [5.95, 1.15, -0.6], rotationY: -Math.PI / 2, side: 'right' },
  // Only in the 2026 room: discreet door to the hidden room "20 Nuits" (WP15, Ahmed).
  hidden: { position: [5.95, 1.0, -3.9], rotationY: -Math.PI / 2, side: 'right', scale: 0.8 },
}

// Fixed viewpoints (point-and-click). Each one lists what can be focused from it.
export const VIEWPOINTS = [
  { id: 'entrance', position: [0, 1.75, 5.2], target: [0, 1.4, -2.5], fov: 58 },
  { id: 'left', position: [-1.2, 1.65, 1.8], target: [-4.2, 1.4, -2.4], fov: 55 },
  { id: 'right', position: [1.2, 1.65, 1.8], target: [4.2, 1.4, -2.4], fov: 55 },
]

/** Which viewpoints can see a slot or door on a given side. */
export function visibleFrom(viewpointId, side) {
  if (viewpointId === 'entrance') return side !== undefined
  return side === viewpointId || side === 'center'
}

/**
 * Put a year's visible events into slots. Wall kinds fill wall slots first, floor kinds floor slots;
 * leftovers take any free slot of the other type; beyond 6 they are returned as `overflow`.
 */
export function assignSlots(events) {
  const free = { wall: SLOTS.filter((s) => s.type === 'wall'), floor: SLOTS.filter((s) => s.type === 'floor') }
  const placed = []
  const leftovers = []
  for (const ev of events) {
    const pref = WALL_KINDS.has(ev.kind) ? 'wall' : 'floor'
    const slot = free[pref].shift()
    if (slot) placed.push({ event: ev, slot })
    else leftovers.push(ev)
  }
  const overflow = []
  for (const ev of leftovers) {
    const slot = free.wall.shift() || free.floor.shift()
    if (slot) placed.push({ event: ev, slot })
    else overflow.push(ev)
  }
  return { placed, overflow }
}

/** Camera pose to look closely at a slot or a door. */
export function focusPoseFor(position, type) {
  const [x, y, z] = position
  if (type === 'wall') return { position: [x * 0.92, 1.75, z + 3.1], target: [x, y, z], fov: 45 }
  if (type === 'door') {
    const dir = x > 0 ? -1 : 1
    return { position: [x + dir * 3, 1.6, z + 0.4], target: [x, 1.2, z], fov: 48 }
  }
  return { position: [x * 0.85, 1.55, z + 2.6], target: [x, 1.05, z], fov: 45 }
}

export const isFutureYear = (year) => year > LAST_PAST_YEAR
