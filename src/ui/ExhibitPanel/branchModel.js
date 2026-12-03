// Pure logic for the branch view (owner: Malak, WP5). No React here, so it is easy to test.
// Rules: PROJECT_BRIEF §2.4. Hidden future events are dropped; revealable ones are kept (shown as forgotten gems).
//
// "Butterfly" memory map: the opened event sits in the centre,
// what led to it spreads on the LEFT wing, what came next on the RIGHT wing,
// each ring further out = one more step (link) away.

/**
 * @param {string} id   the opened event
 * @param {object} api  { getEvent, branchOf, isVisible, isRevealable, parentsOf, childrenOf } (from useMuseum)
 * @returns {{ nodes, edges, maxLeft, maxRight, groups }}
 *   node = { id, year, event, state: 'current'|'past'|'revealed'|'revealable',
 *            relation: 'self'|'ancestor'|'descendant', side: 'center'|'left'|'right', depth, index, count }
 */
export function buildBranchModel(id, api) {
  const current = api.getEvent(id)
  if (!current) return { nodes: [], edges: [], maxLeft: 0, maxRight: 0, groups: 0 }

  const { ancestors, descendants, edges } = api.branchOf(id)
  const visible = new Set([id, ...[...ancestors, ...descendants].filter((x) => api.isVisible(x))])

  // Shortest number of links from the centre, walking only through visible memories.
  const ring = (next) => {
    const depth = new Map([[id, 0]])
    const queue = [id]
    while (queue.length) {
      const cur = queue.shift()
      for (const n of next(cur)) {
        if (visible.has(n) && !depth.has(n)) { depth.set(n, depth.get(cur) + 1); queue.push(n) }
      }
    }
    depth.delete(id)
    return depth
  }
  const up = ring((x) => api.parentsOf(x))
  const down = ring((x) => api.childrenOf(x))

  const stateOf = (eid, ev) => {
    if (eid === id) return 'current'
    if (ev.year <= 2026) return 'past'
    if (api.isRevealable(eid)) return 'revealable'
    return 'revealed' // visible + future + not revealable = already revealed
  }

  const raw = [{ id, side: 'center', depth: 0, relation: 'self' }]
  for (const [eid, d] of up) raw.push({ id: eid, side: 'left', depth: d, relation: 'ancestor' })
  for (const [eid, d] of down) raw.push({ id: eid, side: 'right', depth: d, relation: 'descendant' })

  // Stack the gems of each ring by year, so the map reads top → bottom in time.
  const groups = new Map()
  const nodes = raw
    .map((r) => ({ ...r, event: api.getEvent(r.id) }))
    .sort((a, b) => a.event.year - b.event.year || a.id.localeCompare(b.id))
    .map((r) => {
      const key = `${r.side}:${r.depth}`
      const index = groups.get(key) || 0
      groups.set(key, index + 1)
      return { id: r.id, year: r.event.year, event: r.event, state: stateOf(r.id, r.event), relation: r.relation, side: r.side, depth: r.depth, index, key }
    })
  for (const n of nodes) n.count = groups.get(n.key)

  const shown = new Set(nodes.map((n) => n.id))
  return {
    nodes,
    edges: edges.filter((e) => shown.has(e.from) && shown.has(e.to)),
    maxLeft: Math.max(0, ...up.values()),
    maxRight: Math.max(0, ...down.values()),
    groups: groups.size,
  }
}
