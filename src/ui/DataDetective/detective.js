// Data Detective (WP12, owner: Malak) — "Can we trust this result?"
// Result checked: the PREDICTED YEAR of a future memory. This file re-runs the pipeline's rule
// (pipeline/generate_future.py → TimingModel) in the browser, straight from the museum's data,
// so every number shown can be traced back to real 2006–2026 events.
//
// Rule: year = latest parent year + median gap between REAL linked events of the same domain
//       range = year ± spread (half the interquartile range, at least 1)
//       confidence falls ×0.85 for each step away from the real past.
import allEvents from '../../data/events.json'
import allEdges from '../../data/edges.json'

export const LAST_PAST = 2026
export const FIRST_FUTURE = 2027
export const LAST_YEAR = 2046
export const DEFAULT_GAP = 5
export const MIN_EXAMPLES = 3

// Python's round(): halves go to the even number (2030.5 → 2030).
export function pyRound(x) {
  const f = Math.floor(x)
  const d = x - f
  if (Math.abs(d - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1
  return Math.round(x)
}

export function median(xs) {
  const s = [...xs].sort((a, b) => a - b)
  const n = s.length
  if (!n) return null
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2
}

// Python statistics.quantiles(data, n=4) (method 'exclusive')
export function quartiles(xs) {
  const d = [...xs].sort((a, b) => a - b)
  const ld = d.length
  const m = ld + 1
  const out = []
  for (let i = 1; i < 4; i++) {
    let j = Math.floor((i * m) / 4)
    j = j < 1 ? 1 : j > ld - 1 ? ld - 1 : j
    const delta = i * m - j * 4
    out.push((d[j - 1] * (4 - delta) + d[j] * delta) / 4)
  }
  return out
}

/** Every real link (past → past, forward in time) with its gap, grouped by the domain of the later event. */
export function realLinks(events = allEvents, edges = allEdges) {
  const byId = new Map(events.map((e) => [e.id, e]))
  const out = []
  for (const ed of edges) {
    const a = byId.get(ed.from); const b = byId.get(ed.to)
    if (a && b && Number.isFinite(a.year) && Number.isFinite(b.year) && b.year > a.year && a.year <= LAST_PAST && b.year <= LAST_PAST) {
      out.push({ from: a, to: b, domain: b.domain, gap: b.year - a.year })
    }
  }
  return out
}

export function statsOf(gaps) {
  if (!gaps.length) return { median: DEFAULT_GAP, spread: 2, n: 0 }
  const med = median(gaps)
  let spread
  if (gaps.length >= 4) { const q = quartiles(gaps); spread = Math.max(1, (q[2] - q[0]) / 2) } else {
    spread = gaps.length > 1 ? Math.max(1, (Math.max(...gaps) - Math.min(...gaps)) / 2) : 2
  }
  return { median: med, spread, n: gaps.length }
}

/** Same as TimingModel.predict in the pipeline. */
export function predict(parentYears, gaps, generation) {
  const s = statsOf(gaps)
  const base = Math.max(...parentYears)
  let year = pyRound(base + s.median)
  year = Math.min(LAST_YEAR, Math.max(FIRST_FUTURE, year, base + 1))
  let lo = Math.max(FIRST_FUTURE, Math.floor(year - s.spread))
  let hi = Math.min(LAST_YEAR, Math.ceil(year + s.spread))
  lo = Math.min(lo, year); hi = Math.max(hi, year)
  const sample = 1 - 1 / Math.sqrt(s.n + 1)
  const tight = 1 / (1 + s.spread / 3)
  const conf = (0.25 + 0.55 * sample * tight + 0.2 * tight) * 0.85 ** Math.max(0, generation - 1)
  return { base, year, range: [lo, hi], confidence: Math.round(Math.min(0.95, Math.max(0.05, conf)) * 100) / 100, ...s }
}

function makeGraph(events, edges) {
  const byId = new Map(events.map((e) => [e.id, e]))
  const parents = (id) => edges.filter((ed) => ed.to === id).map((ed) => byId.get(ed.from)).filter(Boolean)
  const genMemo = new Map()
  const generation = (id, seen = new Set()) => {
    const e = byId.get(id)
    if (!e || !e.fictional) return 0
    if (genMemo.has(id)) return genMemo.get(id)
    if (seen.has(id)) return 1
    seen.add(id)
    const g = 1 + Math.max(0, ...parents(id).map((p) => generation(p.id, seen)))
    genMemo.set(id, g)
    return g
  }
  return { byId, parents, generation }
}

/** Everything behind one predicted year: parents, examples, rule, computation. */
export function explain(eventId, events = allEvents, edges = allEdges) {
  const G = makeGraph(events, edges)
  const e = G.byId.get(eventId)
  if (!e || !e.fictional) return null
  const parents = G.parents(eventId)
  const links = realLinks(events, edges)
  const own = links.filter((l) => l.domain === e.domain)
  const usesAll = own.length === 0
  const examples = usesAll ? links : own
  const generation = G.generation(eventId)
  const rule = predict(parents.map((p) => p.year), examples.map((l) => l.gap), generation)
  return {
    event: e, parents, generation, examples, examplesSource: usesAll ? 'all' : e.domain, rule,
    stored: { year: e.year, range: e.year_range, confidence: e.confidence },
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const view = (r) => ({ year: r.year, range: r.range, confidence: r.confidence })

/**
 * Controls on one result. Each: { key, type: 'inconsistent'|'missing'|'duplicate', real, found, before, after }
 *  - real = true: a check on the real data; found = an anomaly was found
 *  - real = false: a replay ("what if this error happened?"), to show the effect of a classic data error
 */
export function checks(eventId, events = allEvents, edges = allEdges) {
  const x = explain(eventId, events, edges)
  if (!x) return []
  const out = []
  const rule = view(x.rule)

  // 1. Stored year vs the rule (inconsistent data: a date typed by hand, or changed after the run)
  out.push({
    key: 'storedVsRule', type: 'inconsistent', real: true,
    found: x.stored.year !== rule.year || !same(x.stored.range, rule.range),
    before: { ...x.stored }, after: { ...x.stored, year: rule.year, range: rule.range },
  })

  // 2. Confidence: counted from the real past (a chain continued in a second run restarted at step 1)
  out.push({
    key: 'confidenceDepth', type: 'inconsistent', real: true,
    found: x.stored.confidence !== rule.confidence,
    before: { ...x.stored }, after: { ...x.stored, confidence: rule.confidence }, generation: x.generation,
  })

  // 3. Too few examples in the domain (missing data) → use all real links instead
  const allGaps = realLinks(events, edges).map((l) => l.gap)
  const fewer = x.examplesSource !== 'all' && x.examples.length < MIN_EXAMPLES
  const withAll = view(predict(x.parents.map((p) => p.year), allGaps, x.generation))
  out.push({
    key: 'fewExamples', type: 'missing', real: true, found: fewer,
    n: x.examples.length, before: rule, after: fewer ? withAll : rule,
  })

  // 4. Replay: one real link entered twice (duplicate) — the one that would move the result most
  let worst = null
  for (const l of x.examples) {
    const gaps = [...x.examples.map((k) => k.gap), l.gap]
    const r = view(predict(x.parents.map((p) => p.year), gaps, x.generation))
    const shift = Math.abs(r.year - rule.year) * 10 + Math.abs(r.range[1] - r.range[0] - (rule.range[1] - rule.range[0]))
    if (!worst || shift > worst.shift) worst = { link: l, r, shift }
  }
  if (worst) {
    out.push({
      key: 'duplicateReplay', type: 'duplicate', real: false, found: true,
      link: { from: worst.link.from.id, to: worst.link.to.id, gap: worst.link.gap },
      before: worst.r, after: rule,
    })
  }
  return out
}

/** Real anomalies across the whole museum (for the doc and the summary line). */
export function auditAll(events = allEvents, edges = allEdges) {
  return events.filter((e) => e.fictional).map((e) => ({
    id: e.id, found: checks(e.id, events, edges).filter((c) => c.real && c.found).map((c) => c.key),
  })).filter((r) => r.found.length)
}

/** The latest decision per control for one memory (from the store's decisionLog). */
export function latestDecisions(eventId, log = []) {
  const out = {}
  for (const d of log) if (d.eventId === eventId && d.check) out[d.check] = d
  return out
}

/** The result shown to visitors: stored values + the corrections the user ACCEPTED on real anomalies. */
export function displayedResult(eventId, log = [], events = allEvents, edges = allEdges) {
  const e = events.find((x) => x.id === eventId)
  if (!e || !e.fictional) return null
  let r = { year: e.year, range: e.year_range, confidence: e.confidence }
  const dec = latestDecisions(eventId, log)
  const corrected = []
  for (const c of checks(eventId, events, edges)) {
    if (!c.real || !c.found || dec[c.key]?.action !== 'accepted') continue
    if (c.key === 'storedVsRule') r = { ...r, year: c.after.year, range: c.after.range }
    if (c.key === 'confidenceDepth') r = { ...r, confidence: c.after.confidence }
    if (c.key === 'fewExamples') r = { ...r, range: c.after.range, confidence: c.after.confidence }
    corrected.push(c.key)
  }
  return { ...r, corrected }
}
