import { useEffect, useMemo, useRef, useState } from 'react'
import { useMuseum } from '../../state/store'
import { field, t } from '../../i18n/index.js'
import { requestReveal } from '../ExhibitPanel/betBridge.js'
import './AccessibleView.css'

export default function AccessibleView() {
  const accessibleMode = useMuseum((state) => state.settings.accessibleMode)
  const lang = useMuseum((state) => state.settings.lang)
  const setSetting = useMuseum((state) => state.setSetting)
  const yearsWithEvents = useMuseum((state) => state.yearsWithEvents)
  const eventsByYear = useMuseum((state) => state.eventsByYear)
  const branchOf = useMuseum((state) => state.branchOf)
  const getEvent = useMuseum((state) => state.getEvent)
  const isVisible = useMuseum((state) => state.isVisible)
  const isRevealable = useMuseum((state) => state.isRevealable)
  const revealed = useMuseum((state) => state.revealed)
  const pendingFocus = useRef(null)
  const [announcement, setAnnouncement] = useState('')

  const years = useMemo(
    () => yearsWithEvents().filter((year) => eventsByYear(year).some((event) => isVisible(event.id))),
    [yearsWithEvents, eventsByYear, isVisible, revealed],
  )

  useEffect(() => {
    const pending = pendingFocus.current
    if (pending && revealed.has(pending.id)) {
      pending.target?.focus()
      pendingFocus.current = null
    }
  }, [revealed])

  const reveal = (id, event) => {
    pendingFocus.current = { id, target: event.currentTarget.closest('li') }
    requestReveal(id, () => {
      const store = useMuseum.getState()
      if (store.reveal(id)) {
        const revealedEvent = store.getEvent(id)
        setAnnouncement(t('accessibleView.revealed', lang, {
          year: revealedEvent.year,
          title: field(revealedEvent, 'title', lang),
        }))
      } else {
        pendingFocus.current = null
        setAnnouncement(t('accessibleView.revealFailed', lang))
      }
    })
  }

  const renderBranchEvent = (id) => {
    const event = getEvent(id)
    if (!event || !isVisible(id)) return null

    if (isRevealable(id)) {
      return (
        <li key={id} className="accessible-view__branch-event" tabIndex="-1">
          <button type="button" onClick={(clickEvent) => reveal(id, clickEvent)}>
            {t('accessibleView.forgottenAction', lang, { year: event.year })}
          </button>
        </li>
      )
    }

    return (
      <li key={id} tabIndex="-1">
        <span>{t('accessibleView.branchEvent', lang, {
          year: event.year,
          title: field(event, 'title', lang),
        })}</span>
      </li>
    )
  }

  const renderEvent = (event) => {
    if (isRevealable(event.id)) {
      return (
        <li key={event.id} className="accessible-view__event" tabIndex="-1">
          <button type="button" onClick={(clickEvent) => reveal(event.id, clickEvent)}>
            {t('accessibleView.forgottenAction', lang, { year: event.year })}
          </button>
        </li>
      )
    }

    const branch = branchOf(event.id)
    const ancestors = branch.ancestors.filter((id) => id !== event.id && isVisible(id))
    const descendants = branch.descendants.filter((id) => id !== event.id && isVisible(id))

    return (
      <li key={event.id} className="accessible-view__event" tabIndex="-1">
        <article>
          <h3>{field(event, 'title', lang)}</h3>
          <p>{field(event, 'summary', lang)}</p>
          {event.fictional && <p className="accessible-view__fiction">{t('panel.fiction', lang)}</p>}
          <details>
            <summary>{t('accessibleView.branchLabel', lang)}</summary>
            {ancestors.length > 0 || descendants.length > 0 ? (
              <>
                <h4>{t('accessibleView.ancestors', lang)}</h4>
                <ul>{ancestors.map(renderBranchEvent)}</ul>
                <h4>{t('accessibleView.descendants', lang)}</h4>
                <ul>{descendants.map(renderBranchEvent)}</ul>
              </>
            ) : (
              <p>{t('accessibleView.branchEmpty', lang)}</p>
            )}
          </details>
        </article>
      </li>
    )
  }

  return (
    <section className={`accessible-view${accessibleMode ? ' is-active' : ''}`} aria-label={t('accessibleView.title', lang)}>
      <div className="accessible-view__toolbar">
        <button
          type="button"
          aria-pressed={accessibleMode}
          aria-controls="accessible-view-content"
          onClick={() => setSetting('accessibleMode', !accessibleMode)}
        >
          {t('museum.accessibleMode', lang)}
        </button>
      </div>
      {accessibleMode && (
        <a className="skip-link accessible-view__skip" href="#accessible-view-content">
          {t('app.skipToContent', lang)}
        </a>
      )}
      <div id="accessible-view-content" className="accessible-view__content" tabIndex="-1" hidden={!accessibleMode}>
        <h1>{t('accessibleView.title', lang)}</h1>
        <p>{t('accessibleView.intro', lang)}</p>
        <p className="visually-hidden" role="status" aria-live="polite">{announcement}</p>
        {years.length > 0 ? (
          <ol className="accessible-view__years">
            {years.map((year) => (
              <li key={year}>
                <section aria-labelledby={`accessible-year-${year}`}>
                  <h2 id={`accessible-year-${year}`}>
                    <time dateTime={String(year)}>{year}</time>
                  </h2>
                  <ul aria-label={t('accessibleView.eventsInYear', lang, { year })}>
                    {eventsByYear(year).filter((event) => isVisible(event.id)).map(renderEvent)}
                  </ul>
                </section>
              </li>
            ))}
          </ol>
        ) : (
          <p>{t('accessibleView.empty', lang)}</p>
        )}
      </div>
    </section>
  )
}
