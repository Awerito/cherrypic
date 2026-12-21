import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import en from '@/locales/en.json'
import es from '@/locales/es.json'

/** the languages the site is written in. The first one is the default */
export const LANGUAGES = ['es', 'en'] as const

/** where the browser keeps the language a visitor chose by hand */
const CHOSEN = 'language'

/** Puts the site in a language, and keeps it for the next visits. */
export function chooseLanguage(language: (typeof LANGUAGES)[number]) {
  localStorage.setItem(CHOSEN, language)
  i18n.changeLanguage(language)
}

await i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { es: { translation: es }, en: { translation: en } },
    supportedLngs: LANGUAGES,
    // a browser in any other language gets Spanish
    fallbackLng: LANGUAGES[0],
    // "es-CL" and "en-US" are answered by "es" and "en"
    load: 'languageOnly',
    detection: {
      // the language a visitor chose by hand, or else that of their browser
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: CHOSEN,
      // the language of the browser is read on every visit, never kept
      caches: [],
    },
    // React escapes what it draws
    interpolation: { escapeValue: false },
  })

// the page says its language, for screen readers and for the browser
const tellLanguage = () => {
  document.documentElement.lang = i18n.resolvedLanguage!
}
tellLanguage()
i18n.on('languageChanged', tellLanguage)

export default i18n
