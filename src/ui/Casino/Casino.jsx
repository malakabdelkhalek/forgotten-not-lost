// Casino wiring (WP11c, owner: Youssef). Connects Ahmed's <BetModal /> (the bet window) to Malak's odds
// (odds.js): the outcomes are the 4 future periods, their probabilities and payouts come from the
// pipeline's uncertainty, and settleBet draws the year the memory resurfaces at.
//
// Chips (memory chips, no real money): 100 on the first visit, then +10 the first time you open each
// real exhibit (learn the past to bet on the future).
import { useCallback } from 'react'
import { useMuseum } from '../../state/store.js'
import BetModal from './BetModal.jsx'
import { oddsFor, settleBet } from './odds.js'
import { useChipRewards } from './chips.js'

const WAGER = { min: 5, max: 50, step: 5 }

const fmtMult = (m, lang) => new Intl.NumberFormat(lang === 'en' ? 'en' : 'fr', { maximumFractionDigits: 1 }).format(m)

/** Odds → the offer shape BetModal expects. */
// WP24: `now` = the room you stand in, so every period offered is still in your future.
export function offerFor(eventId, lang = 'fr', now = useMuseum.getState().currentYear) {
  const odds = oddsFor(eventId, undefined, now)
  if (!odds) return null
  return {
    explain: odds.explain[lang === 'en' ? 'en' : 'fr'],
    choices: odds.buckets.map((b) => {
      const label = `${b.from}–${b.to} · ×${fmtMult(b.multiplier, lang)}${b.favourite ? ' ★' : ''}`
      return { id: b.id, label_fr: label, label_en: label.replace(/,/g, '.'), probability: b.p }
    }),
    wagerRules: WAGER,
  }
}

export default function Casino() {
  const addChips = useMuseum((s) => s.addChips)
  useChipRewards()

  const getProbabilityData = useCallback((eventId, _event, lang) => offerFor(eventId, lang), [])
  const onWagerPlaced = useCallback(({ eventId, choice, wager }) => {
    const r = settleBet(eventId, choice.id, wager, undefined, Math.random, useMuseum.getState().currentYear)
    if (!r) return false
    if (r.payout > 0) addChips(r.payout)
    return { result: { ...r, stake: wager } }
  }, [addChips])

  return <BetModal getProbabilityData={getProbabilityData} onWagerPlaced={onWagerPlaced} />
}
