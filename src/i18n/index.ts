import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import fr from './locales/fr.json'

export const SUPPORTED_LANGUAGES = ['fr', 'en'] as const
export type Language = (typeof SUPPORTED_LANGUAGES)[number]

export function currentLanguage(): Language {
  const lng = i18n.resolvedLanguage ?? 'fr'
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(lng) ? (lng as Language) : 'fr'
}

/** Langue du document et description : lues par les lecteurs d'écran, les moteurs et les traducteurs automatiques. */
function syncDocument() {
  document.documentElement.lang = currentLanguage()
  document.querySelector('meta[name="description"]')?.setAttribute('content', i18n.t('meta.description'))
}

i18n.on('languageChanged', syncDocument)

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { fr: { translation: fr }, en: { translation: en } },
    fallbackLng: 'fr',
    supportedLngs: SUPPORTED_LANGUAGES,
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      lookupLocalStorage: 'nc.lang',
      caches: ['localStorage'],
    },
  })
  .then(syncDocument)

/**
 * Message d'erreur dans la langue du visiteur, à partir du code stable de l'API (RFC 7807 + `code`). Les messages du
 * serveur sont en anglais : ils ne servent de repli que pour les codes sans traduction.
 */
export function problemMessage(code: string | undefined, status: number, detail: string | undefined): string | undefined {
  const errors = (i18n.getResource(currentLanguage(), 'translation', 'errors') ?? {}) as Record<string, string>
  if (code && errors[code]) return errors[code]
  if (status >= 500 || status === 0) return errors.http
  return detail
}

export default i18n
