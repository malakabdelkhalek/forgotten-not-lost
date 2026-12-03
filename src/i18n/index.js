// Tiny i18n helper. Every UI string lives in fr.json / en.json (French is the default).
// Usage: t('museum.room', 'fr', { year: 2006 })
// Fallback order: requested language -> French -> the key itself.
import fr from './fr.json'
import en from './en.json'

const dictionaries = { fr, en }

export function t(key, lang = 'fr', vars = {}) {
  const raw = dictionaries[lang]?.[key] ?? fr[key] ?? key
  return raw.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? `{${name}}`))
}

// Pick the right language field of an event: field(event, 'title', 'en') -> event.title_en || event.title_fr
export function field(obj, name, lang = 'fr') {
  return obj?.[`${name}_${lang}`] || obj?.[`${name}_fr`] || ''
}
