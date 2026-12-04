// « 20 Nuits » — the hidden room (WP15). Opened from the secret panel on the left wall of 2026.
// The museum remembers the Nuit de l'Info itself: 20 editions, 2007 → 2026, one bar per night.
// Data: src/data/nuit_history.json (Ahmed, from the nuitdelinfo.com archives). Accessible dialog:
// focus on the title, Esc / Close to leave, bars are buttons, numbers are also written as text.
import { useEffect, useRef, useState } from 'react'
import { t, field } from '../../i18n/index.js'
import { editions, nightStats } from './nights.js'
import './HiddenRoom.css'

export default function HiddenRoom({ lang = 'fr', onClose }) {
  const headingRef = useRef(null)
  const stats = nightStats()
  const [year, setYear] = useState(stats.tonight?.year ?? editions.at(-1).year)
  const shown = editions.find((e) => e.year === year)
  const num = (n) => new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB').format(n)
  const max = stats.record.participants

  useEffect(() => {
    headingRef.current?.focus()
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault(); e.stopImmediatePropagation(); onClose?.()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const facts = [
    ['participants', shown.participants], ['teams', shown.teams], ['hubs', shown.hubs],
    ['schools', shown.schools], ['challenges', shown.challenges],
  ].filter(([, v]) => Number.isFinite(v))

  return (
    <div className="copilot-page hidden-room" role="dialog" aria-modal="true" aria-labelledby="hr-title">
      <div className="copilot-inner">
        <div className="copilot-top">
          <p className="copilot-eyebrow hr-eyebrow">{t('hidden.eyebrow', lang)}</p>
          <button type="button" className="copilot-close" onClick={onClose}>{t('hidden.close', lang)}</button>
        </div>
        <h1 id="hr-title" tabIndex={-1} ref={headingRef}>{t('hidden.title', lang)}</h1>
        <p className="copilot-lead">{t('hidden.lead', lang)}</p>

        <dl className="hr-stats">
          <div><dt>{num(stats.first.participants)} → {num(max)}</dt><dd>{t('hidden.stat.growth', lang, { first: stats.first.year, record: stats.record.year, x: stats.growth.toLocaleString(lang) })}</dd></div>
          <div><dt>{num(stats.total)}</dt><dd>{t('hidden.stat.total', lang, { n: stats.count - (stats.tonight ? 1 : 0) })}</dd></div>
          {stats.drop && <div><dt>{stats.drop.year}</dt><dd>{t('hidden.stat.drop', lang, { n: num(-stats.drop.delta), prev: stats.drop.prev })}</dd></div>}
        </dl>

        <section aria-labelledby="hr-chart-h">
          <h2 id="hr-chart-h">{t('hidden.chart', lang)}</h2>
          <ol className="hr-bars">
            {editions.map((e) => {
              const tonight = e.provisional
              const pct = tonight ? 100 : Math.max(3, (e.participants / max) * 100)
              const label = tonight
                ? t('hidden.bar.tonight', lang, { year: e.year, n: e.edition })
                : t('hidden.bar', lang, { year: e.year, n: e.edition, p: num(e.participants) })
              return (
                <li key={e.year}>
                  <button type="button" aria-pressed={e.year === year} aria-label={label} title={label}
                    className={`hr-bar${tonight ? ' is-tonight' : ''}`} onClick={() => setYear(e.year)}>
                    <span className="hr-fill" style={{ height: `${pct}%` }} aria-hidden="true" />
                    <span className="hr-year" aria-hidden="true">{String(e.year).slice(2)}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </section>

        <article className={`hr-card${shown.provisional ? ' is-tonight' : ''}`} aria-live="polite">
          <p className="hr-card-k">{t('hidden.edition', lang, { n: shown.edition, year: shown.year })}</p>
          <h2>« {field(shown, 'theme', lang)} »</h2>
          <p className="hr-dates">{field(shown, 'dates', lang)}</p>
          {shown.provisional ? (
            <p className="hr-tonight">{t('hidden.tonight', lang)}</p>
          ) : (
            <dl className="hr-facts">
              {facts.map(([k, v]) => <div key={k}><dt>{num(v)}</dt><dd>{t(`hidden.f.${k}`, lang)}</dd></div>)}
            </dl>
          )}
          {shown.subject_owner && <p><strong>{t('hidden.owner', lang)}</strong> {shown.subject_owner}</p>}
          {shown.national_winner && <p><strong>{t('hidden.winner', lang)}</strong> {shown.national_winner}</p>}
          <p className="hr-source"><a href={shown.source} target="_blank" rel="noreferrer">{t('hidden.source', lang)}</a></p>
        </article>

        <p className="hr-foot">{t('hidden.foot', lang)}</p>
      </div>
    </div>
  )
}
