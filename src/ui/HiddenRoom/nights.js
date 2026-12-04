// « 20 Nuits » (WP15): numbers for the hidden room, read live from src/data/nuit_history.json.
// Pure functions so they can be tested without React.
import history from '../../data/nuit_history.json'

export const editions = [...history].sort((a, b) => a.year - b.year)

export function nightStats(list = editions) {
  const known = list.filter((e) => Number.isFinite(e.participants))
  const first = known[0]
  const record = known.reduce((best, e) => (e.participants > best.participants ? e : best), first)
  // biggest year-on-year fall (2020; the archive gives no reason, so we don't invent one)
  let drop = null
  for (let i = 1; i < known.length; i++) {
    const d = known[i].participants - known[i - 1].participants
    if (d < 0 && (!drop || d < drop.delta)) drop = { year: known[i].year, prev: known[i - 1].year, delta: d }
  }
  return {
    count: list.length,
    first,
    record,
    growth: Math.round((record.participants / first.participants) * 10) / 10,
    total: known.reduce((a, e) => a + e.participants, 0),
    drop,
    tonight: list.find((e) => e.provisional) || null,
  }
}
