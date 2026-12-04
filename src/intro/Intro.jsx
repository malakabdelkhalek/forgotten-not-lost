// Intro (owner: Youssef, WP4). PLACEHOLDER: the "obscure AI" prompt. Any input continues.
// WP4 will add: black screen, flashbacks (max 3 flashes/s), narrator lines one by one,
// the P.S. about the hidden room in 2026, reduced-motion variant, remembered skip.
import { useState } from 'react'
import { t } from '../i18n/index.js'
import { MemoryMeshIntro } from '../ui/MemoryMesh/MemoryMesh.jsx' // WP20: remove with the line below to drop it

export default function Intro({ lang, onDone }) {
  const [value, setValue] = useState('')

  return (
    <>
    <MemoryMeshIntro />
    <section className="intro" aria-labelledby="intro-title">
      <h1 id="intro-title" className="visually-hidden">{t('app.title', lang)}</h1>
      <form
        className="intro-chat"
        onSubmit={(e) => {
          e.preventDefault()
          onDone()
        }}
      >
        <label htmlFor="intro-input" className="visually-hidden">{t('intro.placeholder', lang)}</label>
        <input
          id="intro-input"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t('intro.placeholder', lang)}
          autoComplete="off"
        />
        <button type="submit">{t('intro.send', lang)}</button>
      </form>
      <button type="button" className="intro-skip" onClick={onDone}>{t('intro.skip', lang)}</button>
    </section>
    </>
  )
}
