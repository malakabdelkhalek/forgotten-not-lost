// Data Detective panel (WP12, owner: Malak) — défi BGH « peut-on faire confiance à ce résultat ? »
// Opened from a future memory's exhibit panel ("How do we know?"). Shows: the result, the rule and the
// real data behind it, the controls (real anomalies + one replay), and the decision log.
import { useEffect, useMemo, useRef, useState } from 'react'
import { t, field } from '../../i18n/index.js'
import { useMuseum } from '../../state/store.js'
import { explain, checks, displayedResult, latestDecisions } from './detective.js'
import './DataDetective.css'

const fmt = (r, lang) => (r ? t('dd.value', lang, { year: r.year, min: r.range[0], max: r.range[1], conf: Math.round(r.confidence * 100) }) : '')

function CheckCard({ c, eventId, lang, decision, onDecide, title }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState(false)
  const status = !c.real ? 'replay' : c.found ? 'found' : 'ok'
  const decide = (action) => {
    if (reason.trim().length < 3) { setError(true); return }
    onDecide({ eventId, check: c.key, action, reason: reason.trim(), before: c.before, after: c.after, real: c.real })
    setReason(''); setError(false)
  }
  const id = `dd-${c.key}`
  return (
    <li className={`dd-check dd-${status}`}>
      <h4 id={`${id}-h`}>
        <span className="dd-status">{t(`dd.status.${status}`, lang)}</span> {t(`dd.check.${c.key}.title`, lang)}
      </h4>
      <p>{t(`dd.check.${c.key}.${c.found ? 'found' : 'ok'}`, lang, { n: c.n ?? 0, gen: c.generation ?? 0, from: c.link ? title(c.link.from) : '', to: c.link ? title(c.link.to) : '', gap: c.link?.gap ?? 0 })}</p>
      {c.found && (
        <>
          <div className="dd-compare" role="group" aria-label={t('dd.compare', lang)}>
            <div><span className="dd-label">{t(c.real ? 'dd.before' : 'dd.withError', lang)}</span><strong>{fmt(c.before, lang)}</strong></div>
            <div aria-hidden="true" className="dd-arrow">→</div>
            <div><span className="dd-label">{t(c.real ? 'dd.after' : 'dd.cleaned', lang)}</span><strong>{fmt(c.after, lang)}</strong></div>
          </div>
          {decision && (
            <p className="dd-decided">
              {t(`dd.decided.${decision.action}`, lang)} « {decision.reason} »
            </p>
          )}
          <label htmlFor={`${id}-r`}>{t('dd.reason', lang)}</label>
          <textarea id={`${id}-r`} rows={2} maxLength={200} value={reason} aria-invalid={error}
            aria-describedby={error ? `${id}-err` : undefined}
            onChange={(e) => { setReason(e.target.value); setError(false) }} placeholder={t('dd.reasonHint', lang)} />
          {error && <p id={`${id}-err`} className="dd-error" role="alert">{t('dd.reasonNeeded', lang)}</p>}
          <div className="dd-actions">
            <button type="button" onClick={() => decide('accepted')}>{t('dd.accept', lang)}</button>
            <button type="button" onClick={() => decide('flagged')}>{t('dd.flag', lang)}</button>
          </div>
          {!c.real && <p className="dd-note">{t('dd.replayNote', lang)}</p>}
        </>
      )}
    </li>
  )
}

export default function DataDetective({ eventId, lang = 'fr', onClose }) {
  const log = useMuseum((s) => s.decisionLog)
  const logDecision = useMuseum((s) => s.logDecision)
  const getEvent = useMuseum((s) => s.getEvent)
  const x = useMemo(() => explain(eventId), [eventId])
  const list = useMemo(() => checks(eventId), [eventId])
  const shown = displayedResult(eventId, log)
  const decisions = latestDecisions(eventId, log)
  const mine = log.filter((d) => d.eventId === eventId).slice().reverse()
  const headingRef = useRef(null)
  const [said, setSaid] = useState('')

  useEffect(() => {
    headingRef.current?.focus()
    const onKey = (e) => {
      if (e.key !== 'Escape' || document.querySelector('.hwr-page')) return   // a page opened on top closes first
      e.stopPropagation(); onClose?.()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  if (!x) return null
  const ev = x.event
  const title = (id) => { const e = getEvent(id); return e ? `${field(e, 'title', lang)} (${e.year})` : id }
  const decide = (d) => { logDecision(d); setSaid(t(`dd.decided.${d.action}`, lang) + ' ' + d.reason) }

  return (
    <div className="dd-page" role="dialog" aria-modal="true" aria-labelledby="dd-title">
      <div className="dd-inner">
        <div className="dd-top">
          <p className="dd-eyebrow">{t('dd.eyebrow', lang)}</p>
          <button type="button" onClick={onClose}>{t('dd.close', lang)}</button>
        </div>
        <h2 id="dd-title" tabIndex={-1} ref={headingRef}>{t('dd.title', lang)}</h2>
        <p className="dd-subject">{field(ev, 'title', lang)}</p>

        <section className="dd-result" aria-labelledby="dd-res-h">
          <h3 id="dd-res-h">{t('dd.result', lang)}</h3>
          <p className="dd-big">{fmt(shown, lang)}</p>
          <p className="dd-muted">
            {shown.corrected.length
              ? t('dd.resultCorrected', lang, { year: ev.year })
              : t('dd.resultStored', lang)}
          </p>
        </section>

        <p><button type="button" className="dd-open" onClick={() => window.dispatchEvent(new CustomEvent('museum:open-page', { detail: 'future' }))}>{t('hwr.open', lang)}</button></p>

        <section aria-labelledby="dd-how-h">
          <h3 id="dd-how-h">{t('dd.how', lang)}</h3>
          <p>{t('dd.rule', lang)}</p>
          <ol className="dd-steps">
            <li>{t('dd.step.parents', lang, { list: x.parents.map((p) => title(p.id)).join(' ; '), base: x.rule.base })}</li>
            <li>{t(x.examplesSource === 'all' ? 'dd.step.examplesAll' : 'dd.step.examples', lang, { n: x.rule.n, domain: t(`dd.domain.${ev.domain}`, lang) })}</li>
            <li>{t('dd.step.median', lang, { median: x.rule.median, spread: x.rule.spread })}</li>
            <li>{t('dd.step.calc', lang, { base: x.rule.base, median: x.rule.median, year: x.rule.year, min: x.rule.range[0], max: x.rule.range[1] })}</li>
            <li>{t('dd.step.conf', lang, { gen: x.generation, conf: Math.round(x.rule.confidence * 100) })}</li>
          </ol>
          <details className="dd-data">
            <summary>{t('dd.data', lang, { n: x.examples.length })}</summary>
            <table>
              <caption className="visually-hidden">{t('dd.data', lang, { n: x.examples.length })}</caption>
              <thead><tr><th scope="col">{t('dd.col.from', lang)}</th><th scope="col">{t('dd.col.to', lang)}</th><th scope="col">{t('dd.col.gap', lang)}</th></tr></thead>
              <tbody>
                {x.examples.map((l) => (
                  <tr key={l.from.id + l.to.id}><td>{title(l.from.id)}</td><td>{title(l.to.id)}</td><td>{l.gap}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>

        <section aria-labelledby="dd-checks-h">
          <h3 id="dd-checks-h">{t('dd.checks', lang)}</h3>
          <ul className="dd-checks">
            {list.map((c) => <CheckCard key={c.key} c={c} eventId={eventId} lang={lang} decision={decisions[c.key]} onDecide={decide} title={title} />)}
          </ul>
        </section>

        <section aria-labelledby="dd-log-h">
          <h3 id="dd-log-h">{t('dd.log', lang)}</h3>
          {mine.length === 0 ? <p className="dd-muted">{t('dd.logEmpty', lang)}</p> : (
            <ul className="dd-log">
              {mine.map((d, i) => (
                <li key={i}>
                  <time dateTime={d.at}>{new Date(d.at).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR')}</time>
                  {' — '}<strong>{t(`dd.check.${d.check}.title`, lang)}</strong>
                  {' : '}{t(`dd.action.${d.action}`, lang)} « {d.reason} »
                  {' '}<span className="dd-muted">({fmt(d.before, lang)} → {fmt(d.after, lang)})</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="visually-hidden" aria-live="polite">{said}</p>
      </div>
    </div>
  )
}
