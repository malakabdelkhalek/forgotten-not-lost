import { t } from '../i18n/index.js'
import './About.css'

const sections = [
  ['project', 'about.project.heading'],
  ['team', 'about.team.heading'],
  ['stack', 'about.stack.heading'],
  ['challenges', 'about.challenges.heading'],
  ['ai', 'about.ai.heading'],
  ['license', 'about.license.heading'],
]

const stack = ['react', 'vite', 'three', 'fiber', 'zustand']
const challenges = ['dataDetective', 'responsibleCopilot', 'matrixBug', 'userExperience', 'mascot']

export default function About({ lang = 'fr' }) {
  return (
    <main id="main" className="about-page">
      <header className="about-heading">
        <p className="about-eyebrow">{t('about.eyebrow', lang)}</p>
        <h1>{t('about.title', lang)}</h1>
      </header>

      <nav className="about-nav" aria-label={t('about.navLabel', lang)}>
        <ul>
          {sections.map(([id, labelKey]) => (
            <li key={id}>
              <a href={`#about-${id}`}>{t(labelKey, lang)}</a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="about-project" className="about-section">
        <h2>{t('about.project.heading', lang)}</h2>
        <p>{t('about.project.text', lang)}</p>
      </section>

      <section id="about-team" className="about-section">
        <h2>{t('about.team.heading', lang)}</h2>
        <p>{t('about.team.text', lang)}</p>
      </section>

      <section id="about-stack" className="about-section">
        <h2>{t('about.stack.heading', lang)}</h2>
        <ul className="about-stack-list">
          {stack.map((name) => (
            <li key={name}>{t(`about.stack.${name}`, lang)}</li>
          ))}
        </ul>
      </section>

      <section id="about-challenges" className="about-section">
        <h2>{t('about.challenges.heading', lang)}</h2>
        <ol className="about-challenge-list">
          {challenges.map((challenge) => (
            <li key={challenge}>
              <h3>{t(`about.challenge.${challenge}.title`, lang)}</h3>
              <p>{t(`about.challenge.${challenge}.text`, lang)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="about-ai" className="about-section">
        <h2>{t('about.ai.heading', lang)}</h2>
        <ul className="about-detail-list">
          <li>{t('about.ai.events', lang)}</li>
          <li>{t('about.ai.copilot', lang)}</li>
          <li>{t('about.ai.development', lang)}</li>
        </ul>
      </section>

      <section id="about-license" className="about-section">
        <h2>{t('about.license.heading', lang)}</h2>
        <ul className="about-detail-list">
          <li>{t('about.license.code', lang)}</li>
          <li>{t('about.license.content', lang)}</li>
        </ul>
      </section>
    </main>
  )
}
