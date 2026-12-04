// POST /api/copilot  (WP9, owner: Malak) — Vercel serverless function.
// The API key lives ONLY in the server environment (Vercel → Settings → Environment Variables).
// Body: { question: string, lang?: 'fr'|'en', currentId?: string }
// Reply: { answer, sources: [eventIds], uncertain: boolean, degraded: boolean, aiCalls: 0|1 }
import { createRequire } from 'node:module'
import Anthropic from '@anthropic-ai/sdk'
import {
  MAX_QUESTION, retrieve, outOfMemory, outOfMemoryAnswer, looksLikeInjection, refusalAnswer, templateAnswer,
  SYSTEM, buildUserMessage, parseReply, knownGraph, blurredTarget, blurredAnswer,
} from '../src/copilot/core.js'

const require = createRequire(import.meta.url)
const EVENTS = require('../src/data/events.json')
const EDGES = require('../src/data/edges.json')

export const MODEL = 'claude-haiku-5-5'
// Room for the model's hidden reasoning + a short JSON answer (400 was cut off in real runs).
export const MAX_TOKENS = 1500
const RATE = { windowMs: 60_000, max: 8 }   // per IP, per server instance (best effort)

export function createHandler({ client = null, events = EVENTS, edges = EDGES, now = () => Date.now() } = {}) {
  const hits = new Map()
  const limited = (ip) => {
    const t = now()
    const list = (hits.get(ip) || []).filter((x) => t - x < RATE.windowMs)
    list.push(t)
    hits.set(ip, list)
    if (hits.size > 5000) hits.clear()       // never grows without bound
    return list.length > RATE.max
  }

  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return res.status(405).json({ error: 'POST only' })
    }
    let body = req.body
    if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = {} } }
    body = body || {}
    const lang = body.lang === 'en' ? 'en' : 'fr'
    const question = typeof body.question === 'string' ? body.question.trim() : ''
    const currentId = typeof body.currentId === 'string' ? body.currentId : null
    if (!question) return res.status(400).json({ error: 'question required' })
    if (question.length > MAX_QUESTION) return res.status(413).json({ error: `question longer than ${MAX_QUESTION} characters` })

    const ip = String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
    if (limited(ip)) return res.status(429).json({ error: 'too many questions, wait a minute' })

    // Trap guard: years the museum cannot remember → honest refusal, no AI call.
    if (outOfMemory(question)) return res.status(200).json({ ...outOfMemoryAnswer(lang), degraded: false, aiCalls: 0 })

    if (looksLikeInjection(question)) return res.status(200).json({ ...refusalAnswer(lang), degraded: false, aiCalls: 0 })

    // Asking about a future memory not found yet → say where it waits, nothing more (0 AI call).
    const hidden = blurredTarget(question, { events, edges, revealed: body.revealed, currentId })
    if (hidden) return res.status(200).json({ ...blurredAnswer(hidden, lang), degraded: false, aiCalls: 0 })

    // No spoilers: only the past + the future memories this visitor has revealed.
    const known = knownGraph(events, edges, body.revealed)
    const ctx = retrieve(question, { events: known.events, edges: known.edges, currentId })
    const degraded = (reason) => res.status(200).json({ ...templateAnswer(ctx, { lang, events: known.events, edges: known.edges }), degraded: true, reason, aiCalls: 0 })

    const ai = client || (process.env.ANTHROPIC_API_KEY
      ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 15_000, maxRetries: 1 })
      : null)
    if (!ai) return degraded('no-key')

    try {
      const msg = await ai.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: SYSTEM,
        messages: [{ role: 'user', content: buildUserMessage(question, ctx, lang) }],
      })
      const textOut = (msg.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('')
      const reply = parseReply(textOut, ctx)
      if (!reply || msg.stop_reason === 'max_tokens') {
        console.error('copilot: unusable reply', msg.stop_reason, (msg.content || []).map((b) => b.type).join(','))
        return degraded(msg.stop_reason === 'max_tokens' ? 'cut-off' : 'empty-reply')
      }
      return res.status(200).json({ ...reply, degraded: false, aiCalls: 1 })
    } catch (err) {
      console.error('copilot: AI call failed', err?.status || '', err?.name || '')   // never log the key or the question
      return degraded('ai-error')
    }
  }
}

export default createHandler()
