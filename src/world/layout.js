// Room layout (owner: Youssef, WP3). One reusable classical room for every year.
// Units: metres, three.js space. MUST match blender/build_museum.py (which builds museum_room.glb).
//
//                       FRONT wall (z = -6): exhibits
//          ┌──────────[F1]────[F2]────[F3]──────────┐
//          │            (FP1)       (FP2)           │
//  LEFT    [L1] (LP1)                               │  RIGHT wall (x = +7):
//  wall    [L2]              ◎ you                 DOOR → next year
//  exhibits[L3] (LP2)                               │
//          [secret panel, 2026 only]                │
//          └──────────────── DOOR ← previous year ──┘  BACK wall (z = +6): the door you came in by
//
// You stand on the medallion in the middle and TURN to face a wall (point-and-click).
import { LAST_PAST_YEAR } from '../state/graph.js'

export const ROOM = { width: 14, depth: 12, height: 6.5 }
export const MODELS = { room: '/models/museum_room.glb', props: '/models/museum_props.glb' }

// `kind` decides the stand (from museum_props.glb); the event's own object sits on / in it.
export const WALL_KINDS = new Set(['discovery', 'crisis']) // gilded frame / cracked bronze plaque
export const FLOOR_KINDS = new Set(['invention', 'human']) // square pedestal / round statue base
export const STAND_NODE = { discovery: 'Frame', crisis: 'Plaque', invention: 'Pedestal', human: 'Plinth' }
export const STAND_TOP = { invention: 1.1, human: 0.98 } // height of the stand's top surface

// Turning right goes front → right → back → left → front.
export const FACINGS = ['front', 'right', 'back', 'left']

const ON_FRONT = { wall: 'front', rotationY: 0, normal: [0, 0, 1] }
const ON_LEFT = { wall: 'left', rotationY: Math.PI / 2, normal: [1, 0, 0] }

// Array order = fill order (the most visible spots first).
export const SLOTS = [
  { id: 'F2', type: 'wall', position: [0, 2.7, -5.93], ...ON_FRONT },
  { id: 'F1', type: 'wall', position: [-4.2, 2.7, -5.93], ...ON_FRONT },
  { id: 'F3', type: 'wall', position: [4.2, 2.7, -5.93], ...ON_FRONT },
  { id: 'L2', type: 'wall', position: [-6.93, 2.7, 0], ...ON_LEFT },
  { id: 'L1', type: 'wall', position: [-6.93, 2.7, -3.15], ...ON_LEFT },
  { id: 'L3', type: 'wall', position: [-6.93, 2.7, 3.15], ...ON_LEFT },
  { id: 'FP1', type: 'floor', position: [-2.1, 0, -4.6], ...ON_FRONT },
  { id: 'FP2', type: 'floor', position: [2.1, 0, -4.6], ...ON_FRONT },
  { id: 'LP1', type: 'floor', position: [-5.5, 0, -1.7], ...ON_LEFT },
  { id: 'LP2', type: 'floor', position: [-5.5, 0, 1.7], ...ON_LEFT },
]
export const MAX_EXHIBITS = SLOTS.length

// Interactive parts of museum_room.glb (node names) and the camera pose used to walk up to them.
export const DOORS = {
  next: {
    node: 'DoorNext', wall: 'right',
    approach: { position: [4.4, 1.7, 0], target: [10, 1.6, 0], fov: 55 },
  },
  prev: {
    node: 'DoorPrev', wall: 'back',
    approach: { position: [0, 1.7, 3.4], target: [0, 1.6, 10], fov: 55 },
  },
  secret: {
    node: 'SecretPanel', wall: 'left',
    approach: { position: [-4.3, 1.6, 4.4], target: [-7, 1.3, 5.42], fov: 48 },
  },
}

// Where you stand and look for each facing (standing on the medallion, a step back from the wall you face).
export const VIEWPOINTS = {
  front: { position: [0, 1.7, 2.2], target: [0, 2.2, -6], fov: 60 },
  right: { position: [-1.6, 1.7, 0.3], target: [7, 2.0, 0.3], fov: 60 },
  back: { position: [0, 1.7, -1.6], target: [0, 2.0, 6], fov: 60 },
  left: { position: [1.6, 1.7, 0.3], target: [-7, 2.2, 0.3], fov: 60 },
}

// Entering a room: forward in time you come in through its back door (facing the front wall);
// back in time you come in through its right-wall door (facing the left wall).
export const ARRIVALS = {
  next: { from: { position: [0, 1.75, 5.5], target: [0, 1.9, -6], fov: 66 }, facing: 'front' },
  prev: { from: { position: [6.3, 1.75, 0.3], target: [-7, 1.9, 0.3], fov: 66 }, facing: 'left' },
}

/**
 * Put a year's visible events into slots. Wall kinds fill wall slots first, floor kinds floor slots;
 * leftovers take any free slot of the other type; beyond MAX_EXHIBITS they are returned as `overflow`.
 */
export function assignSlots(events) {
  const free = { wall: SLOTS.filter((s) => s.type === 'wall'), floor: SLOTS.filter((s) => s.type === 'floor') }
  const placed = []
  const leftovers = []
  for (const ev of events) {
    const slot = free[WALL_KINDS.has(ev.kind) ? 'wall' : 'floor'].shift()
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

// The exhibit panel (WP5) covers the right part of the screen: frame the exhibit a bit to the left.
const FOCUS_SHIFT = 0.75

/** Camera pose to look closely at an exhibit: a few steps in front of it, along the wall's normal. */
export function focusPoseFor(slot) {
  const [x, y, z] = slot.position
  const [nx, , nz] = slot.normal
  const [rx, rz] = [nz * FOCUS_SHIFT, -nx * FOCUS_SHIFT] // "to the right" when facing the exhibit
  const dist = slot.type === 'wall' ? 3.3 : 2.9
  const eyeY = slot.type === 'wall' ? 1.85 : 1.75
  const lookY = slot.type === 'wall' ? y : 1.3
  return {
    position: [x + nx * dist + rx, eyeY, z + nz * dist + rz],
    target: [x + rx, lookY, z + rz],
    fov: 45,
  }
}

export const isFutureYear = (year) => year > LAST_PAST_YEAR
