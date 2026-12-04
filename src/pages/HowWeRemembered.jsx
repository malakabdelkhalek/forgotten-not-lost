// « Comment nous nous sommes souvenus du futur » (WP17, owner: Malak).
// The future pipeline explained honestly: AI-assisted imagination + a simple statistical rule
// + human review. Not a trained predictor. Numbers are read live from the museum's data.
import { useEffect, useRef } from 'react'
import { t, field } from '../i18n/index.js'
import events from '../data/events.json'
import edges from '../data/edges.json'
import review from '../data/future_review.json'
import { auditAll, realLinks } from '../ui/DataDetective/detective.js'
import './HowCopilotWorks.css'

export default function HowWeRemembered({ lang = 'fr', onClose }) {
  const headingRef = useRef(null)
  useEffect(() => {
    headingRef.current?.focus()
    // capture phase: this page sits on top of the copilot / Data Detective pages, so Esc closes only it
    const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.stopPropagation(); onClose?.() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const past = events.filter((e) => !e.fictional)
  const future = events.filter((e) => e.fictional)
  const byDomain = {}
  for (const e of future) byDomain[e.domain] = (byDomain[e.domain] || 0) + 1
  const domains = Object.entries(byDomain).sort((a, b) => b[1] - a[1])
  const calls = review.runs.reduce((a, r) => a + r.ai_calls, 0)
  const candidates = review.runs.reduce((a, r) => a + r.candidates, 0)
  const kept = review.runs.reduce((a, r) => a + r.kept, 0)
  const anomalies = auditAll().length
  const links = realLinks().length

  return (
    <div className="copilot-page hwr-page" role="dialog" aria-modal="true" aria-labelledby="hwr-title">
      <div className="copilot-inner">
        <div className="copilot-top">
          <p className="copilot-eyebrow">{t('hwr.eyebrow', lang)}</p>
          <button type="button" className="copilot-close" onClick={onClose}>{t('copilot.close', lang)}</button>
        </div>
        <h1 id="hwr-title" tabIndex={-1} ref={headingRef}>{t('hwr.title', lang)}</h1>
        <p className="copilot-lead">{t('hwr.lead', lang)}</p>

        <section aria-labelledby="hwr-numbers">
          <h2 id="hwr-numbers">{t('hwr.numbers.heading', lang)}</h2>
          <dl className="copilot-facts">
            <div><dt>{t('hwr.numbers.past.k', lang)}</dt><dd>{t('hwr.numbers.past.v', lang, { n: past.length, links })}</dd></div>
            <div><dt>{t('hwr.numbers.ai.k', lang)}</dt><dd>{t('hwr.numbers.ai.v', lang, { calls, model: review.model })}</dd></div>
            <div><dt>{t('hwr.numbers.review.k', lang)}</dt><dd>{t('hwr.numbers.review.v', lang, { candidates, kept, rejected: review.rejected.length })}</dd></div>
            <div><dt>{t('hwr.numbers.museum.k', lang)}</dt><dd>{t('hwr.numbers.museum.v', lang, { n: future.length, hand: review.hand_written.length })}</dd></div>
          </dl>
        </section>

        <section aria-labelledby="hwr-steps">
          <h2 id="hwr-steps">{t('hwr.steps.heading', lang)}</h2>
          <ol>{[1, 2, 3, 4, 5, 6].map((n) => <li key={n}>{t(`hwr.steps.${n}`, lang)}</li>)}</ol>
        </section>

        <section aria-labelledby="hwr-not">
          <h2 id="hwr-not">{t('hwr.not.heading', lang)}</h2>
          <p>{t('hwr.not.text', lang)}</p>
        </section>

        <section aria-labelledby="hwr-rejected">
          <h2 id="hwr-rejected">{t('hwr.rejected.heading', lang)}</h2>
          <ul>
            {review.rejected.map((r) => (
              <li key={r.id}>{r.year} · {field(r, 'title', lang)} — <em>{t(`hwr.reason.${r.reason}`, lang)}</em></li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="hwr-bias">
          <h2 id="hwr-bias">{t('hwr.bias.heading', lang)}</h2>
          <ul>
            <li>{t('hwr.bias.1', lang)}</li>
            <li>{t('hwr.bias.2', lang, { list: domains.map(([d, n]) => `${t(`dd.domain.${d}`, lang)} ${n}`).join(' · ') })}</li>
            <li>{t('hwr.bias.3', lang, { n: anomalies })}</li>
            <li>{t('hwr.bias.4', lang)}</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
