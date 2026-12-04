// "Bug dans la matrice" (WP14, owner: Youssef). Discreet anomalies in the museum, read from
// src/data/glitches.json. The story: in 2046 an AI rebuilds humanity's fading memories, and a few of
// them came back corrupted. Explained (for the jury, after exploring) in docs/BUG_MATRICE.md.
// Rules: no flashing, nothing that blocks a visit, the keyboard/HUD path keeps working.
import GLITCHES from '../data/glitches.json'

export const glitchOf = (type, year, list = GLITCHES) => list.find((g) => g.type === type && g.year === year) || null

/** Event rendered upside down in this room, if any. */
export const isUpsideDown = (eventId, list = GLITCHES) =>
  list.some((g) => g.type === 'upsideDown' && g.eventId === eventId)

/** Year shown on the "next room" door label (the real next year unless the door loops). */
export const shownNextYear = (year, nextYear, list = GLITCHES) => glitchOf('doorLoop', year, list)?.shownYear ?? nextYear

/** Year shown in an exhibit's close-up caption (the real year unless two digits got swapped). */
export const shownEventYear = (event, list = GLITCHES) =>
  list.find((g) => g.type === 'yearSwap' && g.eventId === event.id)?.shownYear ?? event.year

/** Minute's sand flows upwards in this room. */
export const sandFlowsUp = (year, list = GLITCHES) => Boolean(glitchOf('sandUp', year, list))
