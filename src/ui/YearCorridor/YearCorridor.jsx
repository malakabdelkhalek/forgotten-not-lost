import { useMemo, useRef } from 'react'
import { useMuseum } from '../../state/store'
import { t } from '../../i18n/index.js'
import './YearCorridor.css'

export default function YearCorridor() {
  const currentYear = useMuseum((state) => state.currentYear)
  const lang = useMuseum((state) => state.settings.lang)
  const setYear = useMuseum((state) => state.setYear)
  const yearsWithEvents = useMuseum((state) => state.yearsWithEvents)
  const eventsByYear = useMuseum((state) => state.eventsByYear)
  const isVisible = useMuseum((state) => state.isVisible)
  const revealed = useMuseum((state) => state.revealed)
  const buttonRefs = useRef([])

  const years = useMemo(
    () => yearsWithEvents().filter((year) => eventsByYear(year).some((event) => isVisible(event.id))),
    [yearsWithEvents, eventsByYear, isVisible, revealed],
  )

  const handleKeyDown = (event, index) => {
    let targetIndex = null

    if (event.key === 'ArrowRight') targetIndex = Math.min(index + 1, years.length - 1)
    if (event.key === 'ArrowLeft') targetIndex = Math.max(index - 1, 0)
    if (event.key === 'Home') targetIndex = 0
    if (event.key === 'End') targetIndex = years.length - 1

    if (targetIndex !== null) {
      event.preventDefault()
      buttonRefs.current[targetIndex]?.focus()
    }
  }

  return (
    <nav className="year-corridor" aria-label={t('yearCorridor.navLabel', lang)}>
      {years.length > 0 ? (
        <ol className="year-corridor__years">
          {years.map((year, index) => (
            <li key={year}>
              <button
                ref={(element) => { buttonRefs.current[index] = element }}
                type="button"
                className="year-corridor__button"
                data-era={year > 2026 ? 'future' : 'past'}
                data-decade={year % 10 === 6 ? '' : undefined}
                aria-label={t('yearCorridor.yearLabel', lang, { year })}
                aria-current={year === currentYear ? 'true' : undefined}
                onClick={() => setYear(year)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              >
                {year}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="year-corridor__empty">{t('yearCorridor.empty', lang)}</p>
      )}
    </nav>
  )
}
