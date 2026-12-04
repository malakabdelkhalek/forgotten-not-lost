// App shell (owner: Youssef). Other members: change this file only through a PR that says why.
// Shared state comes from Malak's store (src/state/store.js): language, current year, selection.
import { lazy, Suspense, useEffect, useState } from 'react'
import Intro from './intro/Intro.jsx'
import { shouldShowIntro } from './intro/script.js'
import { t } from './i18n/index.js'
import { useMuseum } from './state/store.js'
import ExhibitPanel from './ui/ExhibitPanel/ExhibitPanel.jsx'
import YearCorridor from './ui/YearCorridor/YearCorridor.jsx' // WP6 (Ahmed): jump to any year
import AccessibleView from './ui/AccessibleView/AccessibleView.jsx' // WP6 (Ahmed): text version of the museum (own toggle button)
import Casino from './ui/Casino/Casino.jsx' // WP11: bet window (Ahmed) + odds (Malak), wired in Casino.jsx
import { MemoryMeshCorner } from './ui/MemoryMesh/MemoryMesh.jsx' // WP20 (Malak): 3D memory map — remove this line + the <MemoryMeshCorner /> below to drop it
import HiddenRoom from './ui/HiddenRoom/HiddenRoom.jsx' // WP15: « 20 Nuits », the secret panel in 2026
import Mascot from './ui/Mascot/Mascot.jsx' // WP10 (Youssef): Minute, the hourglass mascot + copilot chat
import HowCopilotWorks from './pages/HowCopilotWorks.jsx' // WP9 (Malak): copilot + « Comment marche notre copilote ? »
import PageOverlay from './pages/PageOverlay.jsx' // WP21 (Malak): About / Credits / themed 404
import HowWeRemembered from './pages/HowWeRemembered.jsx' // WP17 (Malak): how the future was made

// Three.js is heavy: load the 3D world only after the intro (fast first paint, eco-friendlier).
const MuseumCanvas = lazy(() => import('./world/MuseumCanvas.jsx'))

export default function App() {
  // WP4: the intro plays on the first visit; skipped or finished → remembered (settings.introSeen). ?intro replays it.
  const [stage, setStage] = useState(() => (shouldShowIntro(useMuseum.getState().settings.introSeen, window.location.search) || /^\/intro\/?$/.test(window.location.pathname) ? 'intro' : 'museum'))
  const [hiddenRoomOpen, setHiddenRoomOpen] = useState(false)
  // WP9: the copilot page opens over the museum (visit kept). Direct link: /copilote
  const [copilotOpen, setCopilotOpen] = useState(() => /^\/copilo/.test(window.location.pathname))
  const closeCopilot = () => {
    setCopilotOpen(false)
    if (/^\/copilo/.test(window.location.pathname)) window.history.replaceState(null, '', '/')
  }
  // WP17: « Comment nous nous sommes souvenus du futur » — /futur, or any component can
  // dispatch window event 'museum:open-page' with detail 'future' (Data Detective, copilot page).
  const [futureOpen, setFutureOpen] = useState(() => /^\/futur/.test(window.location.pathname))
  const closeFuture = () => {
    setFutureOpen(false)
    if (/^\/futur/.test(window.location.pathname)) window.history.replaceState(null, '', '/')
  }
  // WP21: About (/a-propos), Credits (/credits) and a themed 404 for any unknown address.
  const [page, setPage] = useState(() => {
    const p = window.location.pathname.replace(/\/+$/, '') || '/'
    if (/^\/(a-propos|about)$/.test(p)) return 'about'
    if (/^\/credits$/.test(p)) return 'credits'
    if (p === '/' || /^\/(copilote?|copilot|futur|intro|index\.html)$/.test(p)) return null
    return 'notfound'
  })
  const closePage = () => {
    setPage(null)
    if (window.location.pathname !== '/' && !/^\/(copilo|futur)/.test(window.location.pathname)) window.history.replaceState(null, '', '/')
  }
  useEffect(() => {
    const open = (e) => {
      if (e.detail === 'future') setFutureOpen(true)
      if (e.detail === 'copilot') setCopilotOpen(true)
      if (e.detail === 'about' || e.detail === 'credits') setPage(e.detail)
    }
    window.addEventListener('museum:open-page', open)
    return () => window.removeEventListener('museum:open-page', open)
  }, [])
  const lang = useMuseum((s) => s.settings.lang)
  const setSetting = useMuseum((s) => s.setSetting)
  const accessibleMode = useMuseum((s) => Boolean(s.settings.accessibleMode))
  useEffect(() => { document.documentElement.lang = lang }, [lang])

  return (
    <>
      <a className="skip-link" href="#main">{t('app.skipToContent', lang)}</a>
      <header className="topbar">
        <span className="brand">{t('app.title', lang)}</span>
        <div className="topbar-actions">
          {stage === 'museum' && (
            <button type="button" className="topbar-plan" aria-label={t('mesh.open', lang)} onClick={() => window.dispatchEvent(new CustomEvent('museum:open-plan'))}>
              {t('topbar.plan', lang)}
            </button>
          )}
          <button type="button" className="topbar-copilot" title={t('copilot.openHint', lang)} aria-label={t('copilot.open', lang)} onClick={() => setCopilotOpen(true)}>
            <span className="copilot-long">{t('copilot.open', lang)}</span><span className="copilot-short" aria-hidden="true">{t('copilot.openShort', lang)}</span>
          </button>
          {stage === 'museum' && (
            <button type="button" className="topbar-text" aria-pressed={accessibleMode} onClick={() => setSetting('accessibleMode', !accessibleMode)}
              aria-label={t('topbar.textLabel', lang)}>
              <span className="long">{t('topbar.text', lang)}</span><span className="short" aria-hidden="true">{t('topbar.textShort', lang)}</span>
            </button>
          )}
          <button type="button" className="topbar-about" aria-label={t('about.eyebrow', lang)} onClick={() => setPage('about')}>
            <span className="about-long">{t('about.eyebrow', lang)}</span><span className="about-short" aria-hidden="true">ⓘ</span>
          </button>
          <button type="button" onClick={() => setSetting('lang', lang === 'fr' ? 'en' : 'fr')} lang={lang === 'fr' ? 'en' : 'fr'} aria-label={t('lang.switch', lang)}>
            <span className="long">{t('lang.switch', lang)}</span><span className="short" aria-hidden="true">{lang === 'fr' ? 'EN' : 'FR'}</span>
          </button>
        </div>
      </header>

      <main id="main">
        {stage === 'intro' ? (
          <Intro lang={lang} onDone={() => setStage('museum')} />
        ) : (
          <Suspense fallback={<p role="status" className="loading">{t('world.loading', lang)}</p>}>
            <MuseumCanvas hiddenRoomOpen={hiddenRoomOpen} onOpenHiddenRoom={() => setHiddenRoomOpen(true)} />
            <ExhibitPanel lang={lang} />
            <YearCorridor />
            <AccessibleView />
            <Casino />
            <Mascot />
            <MemoryMeshCorner lang={lang} showButton={false} />
            {hiddenRoomOpen && <HiddenRoom lang={lang} onClose={() => setHiddenRoomOpen(false)} />}
          </Suspense>
        )}
      </main>
      {copilotOpen && <HowCopilotWorks lang={lang} onClose={closeCopilot} />}
      {futureOpen && <HowWeRemembered lang={lang} onClose={closeFuture} />}
      {page && <PageOverlay page={page} lang={lang} onChange={setPage} onClose={closePage} />}
    </>
  )
}
