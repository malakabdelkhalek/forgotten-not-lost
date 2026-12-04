import { describe, it, expect } from 'vitest'
import { pickVoice, speak, canSpeak, roleTone } from './voice.js'

const V = (name, lang) => ({ name, lang })
const list = [V('Microsoft Paul - French', 'fr-FR'), V('Microsoft Denise - French', 'fr-FR'), V('Google UK English Male', 'en-GB'), V('Zira', 'en-US')]

describe('voices', () => {
  it('the AI and Minute get different voices in the right language', () => {
    expect(pickVoice('fr', 'ai', list).name).toMatch(/Paul/)
    expect(pickVoice('fr', 'mascot', list).name).toMatch(/Denise/)
    expect(pickVoice('en', 'mascot', list).name).toBe('Zira')
    expect(pickVoice('de', 'ai', list)).toBeNull()
  })
  it('a natural (neural) voice wins over an old desktop one, and gets a lighter pitch shift', () => {
    const more = [...list, V('Microsoft Henri Online (Natural) - French (France)', 'fr-FR'), V('Microsoft Denise Online (Natural) - French (France)', 'fr-FR')]
    expect(pickVoice('fr', 'ai', more).name).toMatch(/Henri.*Natural/)
    expect(pickVoice('fr', 'mascot', more).name).toMatch(/Denise.*Natural/)
    expect(roleTone('ai', pickVoice('fr', 'ai', more)).pitch).toBeGreaterThan(roleTone('ai', list[0]).pitch)
  })
  it('without speech synthesis, speak() still calls onend (the intro never gets stuck)', () => {
    let ended = 0
    if (!canSpeak()) speak('Bonjour', { onend: () => ended++ })
    expect(canSpeak() || ended === 1).toBe(true)
  })
})
