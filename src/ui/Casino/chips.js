// Memory chips (WP11c): where chips come from. No real money, ever.
import { useEffect } from 'react'
import { useMuseum } from '../../state/store.js'

export const START_CHIPS = 100
export const PER_EXHIBIT = 10
const KEY = 'fnl-chip-rewards' // { start: true, seen: [eventIds] } in localStorage

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || { start: false, seen: [] } } catch { return { start: false, seen: [] } }
}
function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* private mode: rewards just repeat */ } }

/** Pure rule (tested): chips earned for opening `id`, and the new reward state. */
export function rewardFor(state, id, isPast) {
  let gain = 0
  const next = { start: state.start, seen: [...state.seen] }
  if (!next.start) { gain += START_CHIPS; next.start = true }
  if (id && isPast && !next.seen.includes(id)) { gain += PER_EXHIBIT; next.seen.push(id) }
  return { gain, next }
}

/** Starting purse once, then +10 the first time each real (past) exhibit is opened. */
export function useChipRewards() {
  const selectedId = useMuseum((s) => s.selectedEventId)
  useEffect(() => {
    const store = useMuseum.getState()
    const ev = selectedId ? store.getEvent(selectedId) : null
    const { gain, next } = rewardFor(load(), selectedId, Boolean(ev && !ev.fictional))
    if (gain > 0) { store.addChips(gain); save(next) }
  }, [selectedId])
}
