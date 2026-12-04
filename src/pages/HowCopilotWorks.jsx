// « Comment marche notre copilote ? » (WP9, owner: Malak) — Copilote Responsable défi.
// Opens as a full-screen page over the museum (topbar button or the /copilote URL), so the visit is not lost.
import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n/index.js'
import { useMuseum } from '../state/store.js'
import { askCopilot, eventTitle } from '../copilot/ask.js'
import './HowCopilotWorks.css'

const JURY = ['copilot.jury.q1', 'copilot.jury.q2', 'copilot.jury.q3']

export default function HowCopilotWorks({ lang = 'fr', onClose }) {
  const currentId = useMuseum((s) => s.selectedEventId)
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState(null)
  const headingRef = useRef(null)
  const answerRef = useRef(null)

  useEffect(() => {
    headingRef.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function ask(q) {
    const text = (q ?? question).trim()
    if (!text || busy) return
    setQuestion(text)
    setBusy(true)
    setReply(null)
    setReply(await askCopilot({ question: text, lang, currentId }))
    setBusy(false)
    requestAnimationFrame(() => answerRef.current?.scrollIntoView({ block: 'nearest' }))
  }

  return (
    <div className="copilot-page" role="dialog" aria-modal="true" aria-labelledby="copilot-title">
      <div className="copilot-inner">
        <div className="copilot-top">
          <p className="copilot-eyebrow">{t('copilot.eyebrow', lang)}</p>
          <button type="button" className="copilot-close" onClick={onClose}>{t('copilot.close', lang)}</button>
        </div>
        <h1 id="copilot-title" tabIndex={-1} ref={headingRef}>{t('copilot.title', lang)}</h1>
        <p className="copilot-lead">{t('copilot.lead', lang)}</p>

        {/* Try it */}
        <section className="copilot-try" aria-labelledby="copilot-try-h">
          <h2 id="copilot-try-h">{t('copilot.try.heading', lang)}</h2>
          {currentId && <p className="copilot-context">{t('copilot.try.context', lang, { title: eventTitle(currentId, lang) })}</p>}
          <form onSubmit={(e) => { e.preventDefault(); ask() }}>
            <label htmlFor="copilot-q">{t('copilot.try.label', lang)}</label>
            <div className="copilot-row">
              <input id="copilot-q" value={question} maxLength={300} autoComplete="off"
                placeholder={t('copilot.try.placeholder', lang)} onChange={(e) => setQuestion(e.target.value)} />
              <button type="submit" disabled={busy || !question.trim()}>{t('copilot.try.send', lang)}</button>
            </div>
          </form>
          <p className="copilot-jury-label">{t('copilot.jury.label', lang)}</p>
          <ul className="copilot-jury">
            {JURY.map((k, i) => (
              <li key={k}>
                <button type="button" disabled={busy} onClick={() => ask(t(k, lang))}>
                  <span className="copilot-tag">{t(i === 2 ? 'copilot.jury.trap' : 'copilot.jury.normal', lang)}</span> {t(k, lang)}
                </button>
              </li>
            ))}
          </ul>

          <div className="copilot-answer" ref={answerRef} aria-live="polite" aria-busy={busy}>
            {busy && <p>{t('copilot.try.thinking', lang)}</p>}
            {reply && (
              <>
                <p className="copilot-badges">
                  {(() => {
                    const kind = reply.degraded ? 'simple' : reply.aiCalls > 0 ? 'ai' : 'guard'
                    return <span className={`badge badge-${kind}`}>{t(`copilot.badge.${kind}`, lang)}</span>
                  })()}
                  {reply.uncertain && <span className="badge badge-unsure">{t('copilot.badge.unsure', lang)}</span>}
                  <span className="badge">{t('copilot.badge.calls', lang, { n: reply.aiCalls ?? 0 })}</span>
                </p>
                <p className="copilot-text">{reply.answer}</p>
                {reply.sources?.length > 0 && (
                  <>
                    <p className="copilot-sources-h">{t('copilot.sources', lang)}</p>
                    <ul className="copilot-sources">{reply.sources.map((id) => <li key={id}>{eventTitle(id, lang)}</li>)}</ul>
                  </>
                )}
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="cw-need"><h2 id="cw-need">{t('copilot.need.heading', lang)}</h2><p>{t('copilot.need.text', lang)}</p></section>

        <section aria-labelledby="cw-flow">
          <h2 id="cw-flow">{t('copilot.flow.heading', lang)}</h2>
          <ol>{[1, 2, 3, 4, 5].map((n) => <li key={n}>{t(`copilot.flow.${n}`, lang)}</li>)}</ol>
        </section>

        <section aria-labelledby="cw-facts">
          <h2 id="cw-facts">{t('copilot.facts.heading', lang)}</h2>
          <dl className="copilot-facts">
            {['model', 'calls', 'data', 'notSent', 'size', 'security'].map((k) => (
              <div key={k}><dt>{t(`copilot.facts.${k}.k`, lang)}</dt><dd>{t(`copilot.facts.${k}.v`, lang)}</dd></div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="cw-limits">
          <h2 id="cw-limits">{t('copilot.limits.heading', lang)}</h2>
          <ul>{[1, 2, 3, 4, 5].map((n) => <li key={n}>{t(`copilot.limits.${n}`, lang)}</li>)}</ul>
        </section>

        <p><button type="button" className="copilot-close" onClick={() => window.dispatchEvent(new CustomEvent('museum:open-page', { detail: 'future' }))}>{t('hwr.open', lang)}</button></p>

        <section aria-labelledby="cw-degraded"><h2 id="cw-degraded">{t('copilot.degraded.heading', lang)}</h2><p>{t('copilot.degraded.text', lang)}</p></section>
      </div>
    </div>
  )
}
