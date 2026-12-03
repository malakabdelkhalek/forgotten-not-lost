// App shell (owner: Youssef). Other members: change this file only through a PR that says why.
// TEMPORARY: `stage`, `lang` and `year` are local state until Malak's store (WP1, src/state/store.js)
// lands; then they move to useMuseum (settings.lang, settings.introSeen, currentYear).
import { lazy, Suspense, useState } from 'react'
import Intro from './intro/Intro.jsx'
import { t } from './i18n/index.js'
import ExhibitPanel from './ui/ExhibitPanel/ExhibitPanel.jsx'

// Three.js is heavy: load the 3D world only after the intro (fast first paint, eco-friendlier).
const MuseumCanvas = lazy(() => import('./world/MuseumCanvas.jsx'))

export default function App() {
  const [stage, setStage] = useState('intro') // 'intro' | 'museum'
  const [lang, setLang] = useState('fr')
  const [year] = useState(2006)

  return (
    <>
      <a className="skip-link" href="#main">{t('app.skipToContent', lang)}</a>
      <header className="topbar">
        <span className="brand">{t('app.title', lang)}</span>
        <div className="topbar-actions">
          {stage === 'museum' && (
            <button type="button" disabled title="WP6 (Ahmed)">{t('museum.accessibleMode', lang)}</button>
          )}
          <button type="button" onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} lang={lang === 'fr' ? 'en' : 'fr'}>
            {t('lang.switch', lang)}
          </button>
        </div>
      </header>

      <main id="main">
        {stage === 'intro' ? (
          <Intro lang={lang} onDone={() => setStage('museum')} />
        ) : (
          <>
            <h1 className="visually-hidden">{t('museum.room', lang, { year })}</h1>
            <Suspense fallback={<p role="status" className="loading">…</p>}>
              <MuseumCanvas lang={lang} year={year} />
            </Suspense>
            <ExhibitPanel lang={lang} />
            {/* Overlay slots (2D DOM, outside the canvas):
                <ExhibitPanel />   WP5  Malak (done, above)
                <YearCorridor />   WP6  Ahmed
                <AccessibleView /> WP6  Ahmed
                <Mascot />         WP10 Ahmed
                <BetModal />       WP11 Ahmed */}
          </>
        )}
      </main>
    </>
  )
}
