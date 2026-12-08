import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES } from '@/i18n'

export function LanguageSwitch({ className = '' }: { className?: string }) {
  const { t, i18n } = useTranslation()
  const active = i18n.resolvedLanguage
  return (
    <div role="group" aria-label={t('nav.language')} className={`label flex gap-3 ${className}`}>
      {SUPPORTED_LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          onClick={() => void i18n.changeLanguage(lng)}
          aria-pressed={active === lng}
          className={active === lng ? 'text-paper' : 'text-mute transition-colors hover:text-paper'}
        >
          {lng.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
