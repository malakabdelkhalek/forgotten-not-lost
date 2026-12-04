// Full-screen page over the museum (WP21, owner: Malak): « À propos », « Crédits » and the themed 404.
// The visit stays where it was underneath. Tabs switch between About and Credits; Esc or × closes.
import { useEffect, useRef } from 'react'
import { t } from '../i18n/index.js'
import About from './About.jsx'
import Credits from './Credits.jsx'
import NotFound from './NotFound.jsx'
import './PageOverlay.css'

export default function PageOverlay({ page, lang = 'fr', onChange, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose?.() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [page, onClose])

  const label = page === 'credits' ? t('credits.title', lang) : page === 'about' ? t('about.title', lang) : t('notFound.title', lang)
  return (
    <div className={`page-overlay is-${page}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>
      <div className="page-overlay-bar">
        {page !== 'notfound' && (
          <nav className="page-overlay-tabs" aria-label={t('pages.tabs', lang)}>
            <button type="button" aria-current={page === 'about' ? 'page' : undefined} onClick={() => onChange('about')}>{t('about.eyebrow', lang)}</button>
            <button type="button" aria-current={page === 'credits' ? 'page' : undefined} onClick={() => onChange('credits')}>{t('pages.credits', lang)}</button>
          </nav>
        )}
        <button type="button" className="page-overlay-close" onClick={onClose} aria-label={t('pages.close', lang)}>×</button>
      </div>
      {page === 'about' && <About lang={lang} />}
      {page === 'credits' && <Credits lang={lang} />}
      {page === 'notfound' && <NotFound lang={lang} />}
    </div>
  )
}
