// Memory mesh layout (WP20, owner: Malak). Pure functions, no three.js: tested without WebGL.
// Rooms (years) = glass hexagons on a gentle spiral, 2006 → 2046. Memories = small cubes inside their room.
// Links = our real cause → effect edges. Only what the visitor may see: the past, the future memories
// already found, and the next undiscovered ones as « ? » (never further).

export const FIRST_YEAR = 2006
const STEP = 0.85          // distance between two years along the time axis
const TWIST = 0.55         // spiral turn per year (radians)
const RADIUS = 2.6         // spiral radius
const INNER = 0.3         // memories' circle inside a closed room
const OPEN = 0.95          // … and inside an opened room

export function visibleState(events, edges, revealed) {
  const rev = revealed instanceof Set ? revealed : new Set(revealed || [])
  const byId = new Map(events.map((e) => [e.id, e]))
  const known = (e) => !e.fictional || rev.has(e.id)
  const state = new Map()
  for (const e of events) {
    if (known(e)) { state.set(e.id, e.fictional ? 'future' : 'past'); continue }
    const parentKnown = edges.some((ed) => ed.to === e.id && byId.get(ed.from) && known(byId.get(ed.from)))
    if (parentKnown) state.set(e.id, 'blur')
  }
  return state
}

export function roomPosition(year) {
  const t = year - FIRST_YEAR
  const a = t * TWIST
  return [(t - 20) * STEP, Math.sin(a) * RADIUS, Math.cos(a) * RADIUS]
}

/** Everything the scene draws. openYear = the room whose memories are spread out. */
export function buildMesh(events, edges, revealed, openYear = null) {
  const state = visibleState(events, edges, revealed)
  const shown = events.filter((e) => state.has(e.id))
  const years = [...new Set(shown.map((e) => e.year))].sort((a, b) => a - b)
  const rooms = years.map((year) => {
    const members = shown.filter((e) => e.year === year)
    const kind = members.every((e) => state.get(e.id) === 'blur') ? 'blur' : year > 2026 ? 'future' : 'past'
    return { year, pos: roomPosition(year), ids: members.map((e) => e.id), kind }
  })
  const memories = []
  for (const room of rooms) {
    const n = room.ids.length
    const r = room.year === openYear ? OPEN : INNER
    room.ids.forEach((id, i) => {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + 0.4
      const off = n === 1 ? [0, 0, 0] : [Math.cos(a) * r, room.year === openYear ? 0.35 : 0, Math.sin(a) * r]
      const e = shown.find((x) => x.id === id)
      memories.push({ id, year: room.year, state: state.get(id), event: e, pos: room.pos.map((v, k) => v + off[k]) })
    })
  }
  const at = new Map(memories.map((m) => [m.id, m]))
  const links = edges.filter((ed) => at.has(ed.from) && at.has(ed.to)).map((ed) => {
    const a = at.get(ed.from).pos; const b = at.get(ed.to).pos
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.25 + d * 0.07, (a[2] + b[2]) / 2]
    return { ...ed, a, b, mid, blur: at.get(ed.to).state === 'blur' }
  })
  return { rooms, memories, links }
}

/** The branch(es) of some memories: themselves + every cause before + every effect after (visible only). */
export function relatedSet(ids, mesh) {
  const visible = new Set(mesh.memories.map((m) => m.id))
  const out = new Set(ids.filter((id) => visible.has(id)))
  const walk = (start, dir) => {
    const stack = [start]
    while (stack.length) {
      const cur = stack.pop()
      for (const l of mesh.links) {
        const next = dir === 'up' ? (l.to === cur ? l.from : null) : (l.from === cur ? l.to : null)
        if (next && !out.has(next)) { out.add(next); stack.push(next) }
      }
    }
  }
  for (const id of [...out]) { walk(id, 'up'); walk(id, 'down') }
  return out
}

/** Bounding box of some positions → where to put the camera. */
export function frame(points) {
  if (!points.length) return { center: [0, 0, 0], size: 10 }
  const min = [Infinity, Infinity, Infinity]; const max = [-Infinity, -Infinity, -Infinity]
  for (const p of points) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]) }
  const center = min.map((v, k) => (v + max[k]) / 2)
  const size = Math.max(2.5, Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]))
  return { center, size }
}
