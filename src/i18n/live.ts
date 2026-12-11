import type { QueryKey } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { currentLanguage, SUPPORTED_LANGUAGES, type Language } from '@/i18n'

/** Langue courante, réactive : elle fait partie de la clé de cache de toute donnée traduite par le serveur. */
export function useLang(): Language {
  useTranslation()
  return currentLanguage()
}

const neutral = (key: QueryKey) =>
  JSON.stringify(key.map((part) => ((SUPPORTED_LANGUAGES as readonly unknown[]).includes(part) ? '*' : part)))

/**
 * Traduction en temps réel : pendant que le serveur renvoie les textes dans la nouvelle langue, on garde à l'écran
 * ceux de l'ancienne (aucun squelette, aucun saut de page). Ne s'applique que si SEULE la langue a changé.
 */
export function keepAcrossLanguages<T>(key: QueryKey) {
  return (previous: T | undefined, query: { queryKey: QueryKey } | undefined): T | undefined =>
    query && neutral(query.queryKey) === neutral(key) ? previous : undefined
}

/** Titre de l'onglet, traduit et mis à jour au changement de langue. Sans argument : titre général du site. */
export function usePageTitle(title?: string) {
  const { t } = useTranslation()
  const fallback = t('meta.title')
  useEffect(() => {
    document.title = title ? `${title} — NOT CLASSIC` : fallback
    return () => {
      document.title = fallback
    }
  }, [title, fallback])
}
