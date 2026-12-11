import { motion, useReducedMotion } from 'framer-motion'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES } from '@/i18n'
import { useLang } from '@/i18n/live'

/** FR / EN : tout le site bascule en direct, sans rechargement (textes, données du serveur, panier, titre de l'onglet). */
export function LanguageSwitch({ className = '' }: { className?: string }) {
  const { t, i18n } = useTranslation()
  const active = useLang()
  const reduce = useReducedMotion()
  const id = useId()
  return (
    <div role="group" aria-label={t('nav.language')} className={`label flex border border-ink-line p-0.5 ${className}`}>
      {SUPPORTED_LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          lang={lng}
          onClick={() => void i18n.changeLanguage(lng)}
          aria-pressed={active === lng}
          aria-label={i18n.t('nav.switchTo', { lng, language: i18n.t('nav.languageName', { lng }) })}
          className={`relative px-2 py-1 tracking-[0.12em] transition-colors duration-500 ${active === lng ? 'text-ink' : 'text-mute hover:text-paper'}`}
        >
          {active === lng && (
            <motion.span layoutId={reduce ? undefined : `lang-${id}`} className="absolute inset-0 bg-paper" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />
          )}
          <span className="relative">{lng.toUpperCase()}</span>
        </button>
      ))}
    </div>
  )
}
