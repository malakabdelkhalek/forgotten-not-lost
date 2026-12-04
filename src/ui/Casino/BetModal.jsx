import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useMuseum } from '../../state/store.js'
import { field, t } from '../../i18n/index.js'
import { setBetHandler } from '../ExhibitPanel/betBridge.js'
import './BetModal.css'

const isValidOffer = (offer, lang) => {
  if (!Array.isArray(offer?.choices) || offer.choices.length === 0) return false

  const choiceIds = new Set()
  const choicesAreValid = offer.choices.every((choice) => {
    const probability = choice?.probability
    const isValid = typeof choice?.id === 'string'
      && choice.id.length > 0
      && !choiceIds.has(choice.id)
      && Boolean(field(choice, 'label', lang))
      && Number.isFinite(probability)
      && probability >= 0
      && probability <= 1

    choiceIds.add(choice?.id)
    return isValid
  })

  const { min, max, step } = offer.wagerRules || {}
  const rulesAreValid = Number.isFinite(min)
    && Number.isFinite(max)
    && Number.isFinite(step)
    && min > 0
    && max >= min
    && step > 0

  return choicesAreValid && rulesAreValid
}

/**
 * getProbabilityData(eventId, event, lang) returns:
 * { choices: [{ id, label_fr, label_en, probability }], wagerRules: { min, max, step } }
 * probability is a pipeline-supplied number from 0 to 1; wagerRules come from the
 * agreed betting contract. onWagerPlaced records/submits the accepted wager.
 */
export default function BetModal({ getProbabilityData, onWagerPlaced, lang: langProp }) {
  const instanceId = useId()
  const titleId = `${instanceId}-title`
  const descriptionId = `${instanceId}-description`
  const eventHeadingId = `${instanceId}-event`
  const wagerInputId = `${instanceId}-wager`
  const wagerHintId = `${instanceId}-wager-hint`
  const choiceGroupName = `${instanceId}-choice`

  const storeLang = useMuseum((s) => s.settings.lang)
  const lang = langProp || storeLang || 'fr'
  const chips = useMuseum((s) => s.chips)
  const spendChips = useMuseum((s) => s.spendChips)
  const addChips = useMuseum((s) => s.addChips)

  const [request, setRequest] = useState(null)
  const [offer, setOffer] = useState(null)
  const [offerError, setOfferError] = useState('')
  const [choiceId, setChoiceId] = useState('')
  const [wagerValue, setWagerValue] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // WP11c: outcome of the bet, shown before the memory is revealed ({ won, resolvedYear, payout, ... }).
  const [result, setResult] = useState(null)

  const requestRef = useRef(null)
  const dialogRef = useRef(null)
  const headingRef = useRef(null)
  const statusRef = useRef(null)
  const returnFocusRef = useRef(null)

  const event = useMuseum((s) => (request ? s.getEvent(request.eventId) : null))

  const openBet = useCallback((eventId, onDone) => {
    if (requestRef.current) {
      onDone()
      return
    }

    returnFocusRef.current = document.activeElement
    const nextRequest = { eventId, onDone }
    requestRef.current = nextRequest
    setRequest(nextRequest)
    setChoiceId('')
    setWagerValue('')
    setError('')
    setOffer(null)
    setOfferError('')
    setResult(null)
  }, [])

  const finish = useCallback(() => {
    const currentRequest = requestRef.current
    if (!currentRequest) return

    requestRef.current = null
    setRequest(null)
    setError('')
    setResult(null)
    setSubmitting(false)

    const returnFocus = returnFocusRef.current
    returnFocusRef.current = null
    try {
      currentRequest.onDone()
    } finally {
      const restoreFocus = () => {
        if (returnFocus?.isConnected) returnFocus.focus()
      }

      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(restoreFocus)
      } else {
        restoreFocus()
      }
    }
  }, [])

  useEffect(() => {
    setBetHandler(openBet)
    return () => {
      setBetHandler(null)
      const currentRequest = requestRef.current
      requestRef.current = null
      if (currentRequest) currentRequest.onDone()
    }
  }, [openBet])

  useEffect(() => {
    if (!request || !event) return

    if (typeof getProbabilityData !== 'function') {
      setOfferError('unavailable')
      return
    }

    try {
      const nextOffer = getProbabilityData(request.eventId, event, lang)
      if (!nextOffer) {
        setOfferError('unavailable')
        return
      }
      setOffer(nextOffer)
      setOfferError('')
    } catch (offerFailure) {
      console.error('[BetModal] probability data could not be loaded', offerFailure)
      setOfferError('invalid')
    }
  }, [request, event, getProbabilityData, lang])

  useEffect(() => {
    if (!request) return

    headingRef.current?.focus()
    const onKeyDown = (keyboardEvent) => {
      if (keyboardEvent.key === 'Escape') {
        keyboardEvent.preventDefault()
        if (!submitting) finish()
        return
      }

      if (keyboardEvent.key !== 'Tab' || !dialogRef.current) return
      const focusable = Array.from(dialogRef.current.querySelectorAll(
        'button:not(:disabled), input:not(:disabled)',
      ))
      if (focusable.length === 0) {
        keyboardEvent.preventDefault()
        headingRef.current?.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const focusIsOutside = !dialogRef.current.contains(document.activeElement)
      if (keyboardEvent.shiftKey && (document.activeElement === first || document.activeElement === headingRef.current || focusIsOutside)) {
        keyboardEvent.preventDefault()
        last.focus()
      } else if (!keyboardEvent.shiftKey && (document.activeElement === last || focusIsOutside)) {
        keyboardEvent.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [request, finish, submitting])

  useEffect(() => {
    if (submitting) statusRef.current?.focus()
  }, [submitting])

  useEffect(() => {
    if (result) statusRef.current?.focus()
  }, [result])

  const offerIsValid = isValidOffer(offer, lang)
  const choices = offerIsValid ? offer.choices : []
  const wagerRules = offerIsValid ? offer.wagerRules : null
  const maxWager = wagerRules ? Math.min(wagerRules.max, chips) : 0
  const selectedChoice = choices.find((choice) => choice.id === choiceId)
  const wager = wagerValue === '' ? NaN : Number(wagerValue)
  const stepCount = wagerRules ? (wager - wagerRules.min) / wagerRules.step : NaN
  const wagerIsValid = Number.isFinite(wager)
    && wager >= (wagerRules?.min ?? Infinity)
    && wager <= maxWager
    && Math.abs(stepCount - Math.round(stepCount)) < 1e-8
  const canSubmit = offerIsValid
    && Boolean(selectedChoice)
    && wagerIsValid
    && typeof onWagerPlaced === 'function'
    && !submitting

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault()
    setError('')

    if (!offerIsValid) {
      setError(t(offerError === 'invalid' ? 'casino.invalidOffer' : 'casino.oddsUnavailable', lang))
      return
    }
    if (!selectedChoice || !wagerIsValid) {
      setError(t('casino.invalidWager', lang))
      return
    }
    if (typeof onWagerPlaced !== 'function') {
      setError(t('casino.wagerUnavailable', lang))
      return
    }
    if (!spendChips(wager)) {
      setError(t('casino.insufficientChips', lang))
      return
    }

    setSubmitting(true)
    try {
      const accepted = await onWagerPlaced({
        eventId: request.eventId,
        event,
        choice: selectedChoice,
        wager,
      })
      if (accepted === false) {
        addChips(wager)
        setError(t('casino.betFailed', lang))
        return
      }
      // WP11c: show the outcome first; "Continue" then reveals the memory.
      if (accepted && typeof accepted === 'object' && accepted.result) {
        setResult(accepted.result)
        return
      }
      finish()
    } catch (wagerFailure) {
      addChips(wager)
      console.error('[BetModal] wager submission failed', wagerFailure)
      setError(t('casino.betFailed', lang))
    } finally {
      setSubmitting(false)
    }
  }

  if (!request) return null

  let offerMessage = ''
  if (offerError === 'invalid' || (offer && !offerIsValid)) {
    offerMessage = t('casino.invalidOffer', lang)
  } else if (!offerIsValid) {
    offerMessage = t('casino.oddsUnavailable', lang)
  } else if (chips < wagerRules.min) {
    offerMessage = t('casino.insufficientChips', lang)
  } else if (typeof onWagerPlaced !== 'function') {
    offerMessage = t('casino.wagerUnavailable', lang)
  }

  const eventTitle = field(event, 'title', lang) || request.eventId
  const eventSummary = field(event, 'summary', lang)

  return (
    <div className="casino-backdrop">
      <section
        ref={dialogRef}
        className="casino-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <header className="casino-header">
          <p className="casino-eyebrow">{t('casino.eyebrow', lang)}</p>
          <button
            type="button"
            className="casino-close"
            onClick={finish}
            disabled={submitting}
            aria-label={t('casino.close', lang)}
          >
            ×
          </button>
        </header>

        <h2 id={titleId} ref={headingRef} tabIndex={-1} className="casino-title">
          {t('casino.title', lang)}
        </h2>
        <p id={descriptionId} className="casino-intro">{t('casino.intro', lang)}</p>
        {offer?.explain && <p className="casino-explain">{offer.explain}</p>}
        {result && (
          <div className="casino-result">
            <p ref={statusRef} tabIndex={-1} role="status" aria-live="polite" className={`casino-result-line ${result.won ? 'is-won' : 'is-lost'}`}>
              {t('casino.resurfaced', lang, { year: result.resolvedYear })}{' '}
              {result.won
                ? t('casino.won', lang, { payout: result.payout, multiplier: new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(result.multiplier) })
                : t('casino.lost', lang, { stake: result.stake })}
            </p>
            <p className="casino-muted">{t('casino.estimateNote', lang, { year: event?.year ?? '—' })}</p>
            <div className="casino-actions">
              <button type="button" className="casino-submit" onClick={finish} autoFocus>{t('casino.continue', lang)}</button>
            </div>
          </div>
        )}

        <section className="casino-event" aria-labelledby={eventHeadingId}>
          <p className="casino-event-year">{t('casino.eventYear', lang, { year: event?.year ?? '—' })}</p>
          {/* WP11c: the memory stays forgotten until the bet is settled (no spoiler). */}
          <h3 id={eventHeadingId}>{result ? eventTitle : t('casino.hiddenMemory', lang)}</h3>
          {result && eventSummary && <p>{eventSummary}</p>}
        </section>

        <p className="casino-balance" aria-live="polite">
          <span>{t('casino.balance', lang)}</span>
          <strong>{chips} {t('casino.chips', lang)}</strong>
        </p>

        {!result && (
        <form className="casino-form" onSubmit={handleSubmit} aria-busy={submitting}>
          <fieldset className="casino-choices" disabled={!offerIsValid || submitting}>
            <legend>{t('casino.choices', lang)}</legend>
            {choices.length > 0 ? choices.map((choice) => (
              <label className={`casino-choice${choiceId === choice.id ? ' is-selected' : ''}`} key={choice.id}>
                <input
                  type="radio"
                  name={choiceGroupName}
                  value={choice.id}
                  checked={choiceId === choice.id}
                  onChange={() => setChoiceId(choice.id)}
                />
                <span className="casino-choice-label">{field(choice, 'label', lang)}</span>
                <span className="casino-probability">
                  {t('casino.probability', lang)}:{' '}
                  {new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 2 }).format(choice.probability)}
                </span>
              </label>
            )) : (
              <p className="casino-muted">{offerMessage}</p>
            )}
          </fieldset>

          <div className="casino-wager">
            <label htmlFor={wagerInputId}>{t('casino.wager', lang)}</label>
            <input
              id={wagerInputId}
              type="number"
              min={wagerRules?.min}
              max={wagerRules ? maxWager : undefined}
              step={wagerRules?.step}
              value={wagerValue}
              onChange={(inputEvent) => setWagerValue(inputEvent.currentTarget.value)}
              disabled={!offerIsValid || chips < (wagerRules?.min ?? Infinity) || submitting}
              aria-describedby={wagerHintId}
              aria-invalid={wagerValue !== '' && !wagerIsValid}
            />
            <p id={wagerHintId} className="casino-muted">
              {wagerRules && t('casino.wagerRange', lang, { min: wagerRules.min, max: maxWager, step: wagerRules.step })}
            </p>
          </div>

          <p
            ref={statusRef}
            className="casino-status"
            role={error ? 'alert' : 'status'}
            aria-live="polite"
            tabIndex={-1}
          >
            {submitting ? t('casino.submitting', lang) : error || offerMessage}
          </p>

          <div className="casino-actions">
            <button type="submit" className="casino-submit" disabled={!canSubmit}>
              {submitting ? t('casino.submitting', lang) : t('casino.placeBet', lang)}
            </button>
            <button type="button" className="casino-cancel" onClick={finish} disabled={submitting}>
              {t('casino.cancel', lang)}
            </button>
          </div>
        </form>
        )}
      </section>
    </div>
  )
}
