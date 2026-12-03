// Pure graph helpers (no React, no storage) — easy to test and reuse.
// Rules: PROJECT_BRIEF §2.2 (graph) and §2.4 (reveal rules).

export const LAST_PAST_YEAR = 2026;

export const isPastEvent = (ev) => Boolean(ev) && ev.year <= LAST_PAST_YEAR;

/** Build lookup tables once: events by id, parents/children lists, events by year. */
export function buildGraph(events, edges) {
  const byId = new Map(events.map((e) => [e.id, e]));
  const parents = new Map(events.map((e) => [e.id, []]));
  const children = new Map(events.map((e) => [e.id, []]));
  for (const edge of edges) {
    if (!byId.has(edge.from) || !byId.has(edge.to)) continue; // the validator reports these
    children.get(edge.from).push(edge.to);
    parents.get(edge.to).push(edge.from);
  }
  const byYear = new Map();
  for (const e of events) {
    if (!byYear.has(e.year)) byYear.set(e.year, []);
    byYear.get(e.year).push(e);
  }
  const years = [...byYear.keys()].sort((a, b) => a - b);
  return { events, edges, byId, parents, children, byYear, years };
}

/** Past events always count as revealed; future ones only if in `revealed`. */
export function isRevealedIn(g, id, revealed) {
  const ev = g.byId.get(id);
  if (!ev) return false;
  return isPastEvent(ev) || revealed.has(id);
}

/** A hidden future event is revealable when at least one parent is revealed. */
export function isRevealableIn(g, id, revealed) {
  const ev = g.byId.get(id);
  if (!ev || isPastEvent(ev) || revealed.has(id)) return false;
  return (g.parents.get(id) || []).some((p) => isRevealedIn(g, p, revealed));
}

/** Visible = past, revealed future, or revealable future (shown blurred). */
export function isVisibleIn(g, id, revealed) {
  return isRevealedIn(g, id, revealed) || isRevealableIn(g, id, revealed);
}

function walk(start, next) {
  const seen = new Set();
  const stack = [...(next.get(start) || [])];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(next.get(id) || []));
  }
  return seen;
}

/**
 * Branch of an event = all its ancestors + all its descendants (transitive),
 * plus every edge between events of that branch. Lists are sorted by year.
 * Visibility is NOT filtered here: the UI decides with isVisible / isRevealable.
 */
export function branchOfIn(g, id) {
  if (!g.byId.has(id)) return { ancestors: [], descendants: [], edges: [] };
  const anc = walk(id, g.parents);
  const desc = walk(id, g.children);
  const inBranch = new Set([id, ...anc, ...desc]);
  const sortIds = (set) => [...set].sort((a, b) => g.byId.get(a).year - g.byId.get(b).year || a.localeCompare(b));
  return {
    ancestors: sortIds(anc),
    descendants: sortIds(desc),
    edges: g.edges.filter((e) => inBranch.has(e.from) && inBranch.has(e.to)),
  };
}
