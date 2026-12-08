import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { NAV_ITEMS } from './navItems'

export function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="border-t border-ink-line px-5 py-16 md:px-10">
      <div className="mx-auto grid max-w-screen-2xl gap-12 md:grid-cols-[2fr_1fr]">
        <div>
          <p className="font-display text-4xl uppercase md:text-6xl">{t('brand.slogan')}</p>
          <p className="mt-6 max-w-md text-sm text-mute">{t('footer.origin')}</p>
        </div>
        <nav aria-label={t('nav.footer')}>
          <ul className="flex flex-col gap-3">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="label text-mute transition-colors hover:text-paper">
                  {t(item.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="label mx-auto mt-16 max-w-screen-2xl text-mute">
        © {new Date().getFullYear()} NOT CLASSIC. {t('footer.rights')}
      </p>
    </footer>
  )
}
