import { t } from '../i18n/index.js'
import credits from '../data/credits.json'
import './Credits.css'

export default function Credits({ lang = 'fr' }) {
  return (
    <main id="main" className="credits-page">
      <header className="credits-heading">
        <p className="credits-eyebrow">{t('credits.eyebrow', lang)}</p>
        <h1>{t('credits.title', lang)}</h1>
        <p>{t('credits.intro', lang)}</p>
      </header>

      <section aria-labelledby="credits-assets-title">
        <h2 id="credits-assets-title">{t('credits.assetsHeading', lang)}</h2>
        <p className="credits-empty">{t('credits.emptyState', lang)}</p>
        <div className="credits-table-wrap">
          <table className="credits-table">
            <caption>{t('credits.tableCaption', lang)}</caption>
            <thead>
              <tr>
                <th scope="col">{t('credits.name', lang)}</th>
                <th scope="col">{t('credits.type', lang)}</th>
                <th scope="col">{t('credits.author', lang)}</th>
                <th scope="col">{t('credits.license', lang)}</th>
                <th scope="col">{t('credits.url', lang)}</th>
              </tr>
            </thead>
            <tbody>
              {credits.map((asset) => (
                <tr key={asset.name}>
                  <th scope="row">{asset.name}</th>
                  <td>{t(`credits.type.${asset.type}`, lang)}</td>
                  <td>{asset.author}</td>
                  <td>{asset.license}</td>
                  <td>
                    <a href={asset.url} target="_blank" rel="noreferrer">
                      {asset.url}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="credits-license-note">{t('credits.allowedLicenses', lang)}</p>
    </main>
  )
}
