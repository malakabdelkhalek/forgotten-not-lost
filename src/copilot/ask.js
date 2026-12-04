// Browser helper (WP9, owner: Malak). Ahmed's mascot chat can call askCopilot() too.
// If the server function cannot be reached (offline, local `npm run dev`, outage), the answer is
// built here from the graph: the museum keeps working without AI (degraded mode).
import events from '../data/events.json'
import edges from '../data/edges.json'
import { retrieve, outOfMemory, outOfMemoryAnswer, looksLikeInjection, refusalAnswer, templateAnswer, MAX_QUESTION } from './core.js'

export function localAnswer({ question, lang = 'fr', currentId = null }) {
  if (outOfMemory(question)) return { ...outOfMemoryAnswer(lang), degraded: false, aiCalls: 0 }
  if (looksLikeInjection(question)) return { ...refusalAnswer(lang), degraded: false, aiCalls: 0 }
  const ctx = retrieve(question, { events, edges, currentId })
  return { ...templateAnswer(ctx, { lang, events, edges }), degraded: true, reason: 'offline', aiCalls: 0 }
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
      body: JSON.stringify({ question: q, lang, currentId }),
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
