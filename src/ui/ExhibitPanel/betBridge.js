// Hook point between the branch view (Malak, WP5) and the casino bet (Ahmed, WP11).
//
// Ahmed: when your bet UI is ready, register it once (e.g. in your Casino module or a useEffect):
//   import { setBetHandler } from '../ExhibitPanel/betBridge.js'
//   setBetHandler(openBet)            // openBet(eventId, onDone)
// Call onDone() when the bet is finished (won or lost); the branch view then reveals the event.
// Until a handler is registered, clicking a blurred memory reveals it directly.

let handler = null

export function setBetHandler(fn) {
  handler = typeof fn === 'function' ? fn : null
}

/** Runs the bet (if any), then calls onDone. Never blocks the reveal if the bet UI crashes. */
export function requestReveal(eventId, onDone) {
  if (!handler) { onDone(); return }
  let finished = false
  const done = () => { if (!finished) { finished = true; onDone() } }
  try {
    handler(eventId, done)
  } catch (err) {
    console.error('[betBridge] bet handler failed, revealing anyway', err)
    done()
  }
}
