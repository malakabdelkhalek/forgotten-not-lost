import { t } from '../i18n/index.js'
import './NotFound.css'

export default function NotFound({ lang = 'fr' }) {
  return (
    <main id="main" className="not-found-page">
      <div className="not-found-card">
        <p className="not-found-number" aria-label={t('notFound.codeLabel', lang)}>
          {t('notFound.code', lang)}
        </p>
        <p className="not-found-eyebrow">{t('notFound.eyebrow', lang)}</p>
        <h1>{t('notFound.title', lang)}</h1>
        <p className="not-found-message">{t('notFound.message', lang)}</p>
        <nav aria-label={t('notFound.navigation', lang)}>
          <a className="not-found-home" href="/">
            {t('notFound.homeLink', lang)}
          </a>
        </nav>
      </div>
    </main>
  )
}
