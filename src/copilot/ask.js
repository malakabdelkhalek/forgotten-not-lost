// Browser helper (WP9, owner: Malak). Ahmed's mascot chat can call askCopilot() too.
// If the server function cannot be reached (offline, local `npm run dev`, outage), the answer is
// built here from the graph: the museum keeps working without AI (degraded mode).
import events from '../data/events.json'
import edges from '../data/edges.json'
import { retrieve, outOfMemory, outOfMemoryAnswer, looksLikeInjection, refusalAnswer, templateAnswer, knownGraph, blurredTarget, blurredAnswer, MAX_QUESTION } from './core.js'
import { useMuseum } from '../state/store.js'

// The future memories this visitor has revealed (no spoilers: the copilot never sees the others).
const revealedIds = () => { try { return [...(useMuseum.getState().revealed || [])] } catch { return [] } }

export function localAnswer({ question, lang = 'fr', currentId = null, revealed = revealedIds() }) {
  if (outOfMemory(question)) return { ...outOfMemoryAnswer(lang), degraded: false, aiCalls: 0 }
  if (looksLikeInjection(question)) return { ...refusalAnswer(lang), degraded: false, aiCalls: 0 }
  const hidden = blurredTarget(question, { events, edges, revealed, currentId })
  if (hidden) return { ...blurredAnswer(hidden, lang), degraded: false, aiCalls: 0 }
  const known = knownGraph(events, edges, revealed)
  const ctx = retrieve(question, { events: known.events, edges: known.edges, currentId })
  return { ...templateAnswer(ctx, { lang, events: known.events, edges: known.edges }), degraded: true, reason: 'offline', aiCalls: 0 }
}

export async function askCopilot({ question, lang = 'fr', currentId = null, timeoutMs = 20000 }) {
  const q = String(question || '').trim().slice(0, MAX_QUESTION)
  if (!q) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const r = await fetch('/api/copilot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: q, lang, currentId, revealed: revealedIds() }),
      signal: ctrl.signal,
    })
    if (r.status === 429) return { answer: lang === 'en' ? 'Too many questions: wait a minute, then try again.' : 'Trop de questions : attendez une minute puis réessayez.', sources: [], uncertain: true, degraded: true, reason: 'rate-limit', aiCalls: 0 }
    const data = r.headers.get('content-type')?.includes('json') ? await r.json() : null
    if (!r.ok || !data?.answer) return localAnswer({ question: q, lang, currentId })
    return data
  } catch {
    return localAnswer({ question: q, lang, currentId })
  } finally {
    clearTimeout(timer)
  }
}

export const eventTitle = (id, lang = 'fr') => {
  const e = events.find((x) => x.id === id)
  return e ? `${lang === 'en' ? e.title_en || e.title_fr : e.title_fr} (${e.year})` : id
}
