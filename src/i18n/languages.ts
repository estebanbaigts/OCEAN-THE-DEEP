export const LANGUAGES = ['fr', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

/** A text in every language of the film. */
export type Localised = Record<Language, string>

const KEY = 'ocean-language'

// Browsers that block site data throw on the mere access to localStorage.
function readStored() {
  try {
    return window.localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function storeLanguage(language: Language) {
  try {
    window.localStorage.setItem(KEY, language)
  } catch {
    // The choice then lasts for this visit only.
  }
}

export function detectLanguage(): Language {
  if (typeof window === 'undefined') return 'en'
  const stored = readStored()
  if (stored === 'fr' || stored === 'en') return stored
  return window.navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}
