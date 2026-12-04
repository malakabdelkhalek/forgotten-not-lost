// Odds for "Bet on the future" (WP11, odds part — owner: Malak; bet UI: Ahmed).
// The odds ARE our pipeline's real uncertainty (the "AI component" of the CGI défi):
//   year        = the pipeline's predicted year (median gap between linked real events)
//   year_range  = ± half the spread of those real gaps (an IQR band ≈ the middle half of real cases)
//   confidence  = decays ×0.85 per generation away from the real past
// Rule (simple on purpose, shown to players):
//   • share of chances INSIDE year_range = 50 % + confidence / 2   (an IQR band holds at least half the cases;
//     the more confident the pipeline, the more it trusts its band)
//   • inside the band: highest on the predicted year, lower towards the edges (triangle)
//   • the rest is spread evenly over the other future years 2027–2046 (surprises happen)
// Payout = fair odds × 0.9 (the house always forgets 10 %). No real money, ever: chips only.
// Outcome: when the memory resurfaces, its year is DRAWN from this same distribution (drawYear), so the
// favourite usually wins but not always: a real bet, and the odds are exactly the chances of winning.
import allEvents from '../../data/events.json'

export const FUTURE_START = 2027
export const FUTURE_END = 2046
export const BUCKETS = [[2027, 2031], [2032, 2036], [2037, 2041], [2042, 2046]]
export const HOUSE_EDGE = 0.1
const MIN_MULTIPLIER = 1.1

// WP24: you can only bet on what is still ahead of you. `now` = the year of the room you stand in;
// every option starts after it (never a period that is already your past).
export const firstBetYear = (now) => Math.max(FUTURE_START, (Number(now) || 0) + 1)
const clampTo = (start) => (y) => Math.min(FUTURE_END, Math.max(start, y))
const clampYear = clampTo(FUTURE_START)

/** The bet periods from `start` to 2046: up to 4 near-equal ranges (2027 → the classic 4 × 5 years). */
export function bucketsFrom(start = FUTURE_START) {
  const n = FUTURE_END - start + 1
  if (n <= 0) return []
  const k = Math.min(4, n)
  const out = []
  let a = start
  for (let i = 0; i < k; i++) {
    const len = Math.floor(n / k) + (i >= k - (n % k) ? 1 : 0)
    out.push([a, a + len - 1]); a += len
  }
  return out
}

export function insideShare(confidence) {
  const c = Math.min(1, Math.max(0, Number(confidence) || 0))
  return 0.5 + c / 2
}

/** Probability of each future year (sums to 1). */
export function yearDistribution(event, start = FUTURE_START) {
  const clamp = clampTo(start)
  const year = clamp(event.year)
  const [lo, hi] = (event.year_range || [year, year]).map(clamp)
  const inside = []
  for (let y = lo; y <= hi; y++) inside.push(y)
  const reach = Math.max(year - lo, hi - year) + 1
  const weights = inside.map((y) => reach - Math.abs(y - year))      // triangle, peak on the predicted year
  const wSum = weights.reduce((a, b) => a + b, 0)
  const outsideYears = FUTURE_END - start + 1 - inside.length
  const pin = outsideYears > 0 ? insideShare(event.confidence) : 1
  const pOut = outsideYears > 0 ? (1 - pin) / outsideYears : 0
  const out = []
  for (let y = start; y <= FUTURE_END; y++) {
    const i = inside.indexOf(y)
    out.push({ year: y, p: i >= 0 ? (pin * weights[i]) / wSum : pOut })
  }
  return out
}

export function multiplierFor(p) {
  if (!(p > 0)) return null
  return Math.max(MIN_MULTIPLIER, Math.floor(((1 - HOUSE_EDGE) / p) * 10) / 10)
}

const bucketId = ([a, b]) => `${a}-${b}`
const pct = (p) => Math.round(p * 100)

/**
 * Odds for one future event, or null (past event / unknown id).
 * Returns { eventId, predicted, range, confidence, insideShare, years:[{year,p}],
 *           buckets:[{id, from, to, p, multiplier, favourite}], explain:{fr,en} }
 */
export function oddsFor(eventId, events = allEvents, now = null) {
  const e = events.find((x) => x.id === eventId)
  if (!e || !e.fictional) return null
  const start = firstBetYear(now)
  if (start > FUTURE_END) return null
  const years = yearDistribution(e, start)
  const buckets = bucketsFrom(start).map(([from, to]) => {
    const p = years.filter((y) => y.year >= from && y.year <= to).reduce((a, y) => a + y.p, 0)
    return { id: bucketId([from, to]), from, to, p, multiplier: multiplierFor(p), favourite: false }
  })
  const best = buckets.reduce((a, b) => (b.p > a.p ? b : a))
  best.favourite = true
  const clamp = clampTo(start)
  const predicted = clamp(e.year)
  const range = (e.year_range || [e.year, e.year]).map(clamp)
  const share = insideShare(e.confidence)
  return {
    eventId,
    from: start,
    predicted,
    range,
    confidence: e.confidence,
    insideShare: share,
    years,
    buckets,
    explain: {
      fr: `Notre pipeline place ce souvenir vers ${predicted}, probablement entre ${range[0]} et ${range[1]} (confiance ${pct(e.confidence)} %). `
        + `${pct(share)} % des chances sont dans cet intervalle, le reste est réparti sur les autres années. Au dévoilement, l'année est tirée selon ces chances. Gains = cote juste × 0,9.`,
      en: `Our pipeline places this memory around ${predicted}, probably between ${range[0]} and ${range[1]} (confidence ${pct(e.confidence)}%). `
        + `${pct(share)}% of the chances are in that range, the rest is spread over the other years. On reveal, the year is drawn with these chances. Payout = fair odds × 0.9.`,
    },
  }
}

/** The bucket a year falls in (default: the year placed by the pipeline). */
export function winningBucket(eventId, events = allEvents, year = null, now = null) {
  const e = events.find((x) => x.id === eventId)
  if (!e) return null
  const y = year ?? e.year
  const b = bucketsFrom(firstBetYear(now)).find(([a, z]) => y >= a && y <= z)
  return b ? bucketId(b) : null
}

/** The year a future memory resurfaces at, drawn from its odds. rng() in [0, 1) (injectable for tests). */
export function drawYear(event, rng = Math.random, now = null) {
  const years = yearDistribution(event, firstBetYear(now))
  let r = rng()
  for (const y of years) {
    r -= y.p
    if (r < 0) return y.year
  }
  return years[years.length - 1].year // rounding guard
}

/**
 * Settle a bet. stake = whole chips (already spent with spendChips by the UI).
 * The memory's year is drawn from its odds (drawYear), so the favourite can lose.
 * Returns { won, resolvedYear, winningBucket, multiplier, payout } — payout = chips to give back with
 * addChips (0 if lost). Show resolvedYear to the player ("this memory resurfaced in …").
 */
export function settleBet(eventId, chosenBucketId, stake, events = allEvents, rng = Math.random, now = null) {
  const odds = oddsFor(eventId, events, now)
  if (!odds) return null
  const event = events.find((x) => x.id === eventId)
  const resolvedYear = drawYear(event, rng, now)
  const chosen = odds.buckets.find((b) => b.id === chosenBucketId)
  const win = winningBucket(eventId, events, resolvedYear, now)
  const s = Math.max(0, Math.floor(Number(stake) || 0))
  const won = Boolean(chosen) && chosen.id === win
  return { won, resolvedYear, winningBucket: win, multiplier: chosen?.multiplier ?? null, payout: won ? Math.floor(s * chosen.multiplier) : 0 }
}
