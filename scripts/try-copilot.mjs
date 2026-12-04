// Try the real copilot locally with the key from .env (never printed):
//   node scripts/try-copilot.mjs "Why does CRISPR matter?" en
import { readFileSync, existsSync } from 'node:fs'

if (!process.env.ANTHROPIC_API_KEY && existsSync('.env')) {
  const line = readFileSync('.env', 'utf8').replace(/^﻿/, '').split(/\r?\n/).find((l) => l.startsWith('ANTHROPIC_API_KEY='))
  if (line) process.env.ANTHROPIC_API_KEY = line.slice('ANTHROPIC_API_KEY='.length).trim()
}
const { default: handler } = await import('../api/copilot.js')
const question = process.argv[2] || 'Why does CRISPR matter, and what did it lead to?'
const lang = process.argv[3] || 'en'
const res = {
  setHeader() {},
  status(code) { this.code = code; return this },
  json(body) { console.log(`HTTP ${this.code}`); console.log(JSON.stringify(body, null, 2)); return this },
}
await handler({ method: 'POST', headers: {}, body: { question, lang } }, res)
