import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { prefetchPage } from '@/app/pages'
import { Link } from 'react-router-dom'
import { NAV_ITEMS } from './navItems'

const LETTERS = 'NOT CLASSIC'.split('')

export function Footer() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  return (
    <footer className="overflow-hidden border-t border-ink-line px-5 pt-16 md:px-10">
      <div className="mx-auto grid max-w-screen-2xl gap-12 md:grid-cols-[2fr_1fr]">
        <div>
          <p className="font-display text-4xl uppercase md:text-6xl">{t('brand.slogan')}</p>
          <p className="mt-6 max-w-md text-sm text-mute">{t('footer.origin')}</p>
        </div>
        <nav aria-label={t('nav.footer')}>
          <ul className="flex flex-col gap-3">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <Link to={item.to} onPointerEnter={() => prefetchPage(item.to)} className="label text-mute transition-colors hover:text-paper">
                  {t(item.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      {/* Signature géante : les lettres montent une à une quand le pied de page entre dans l'écran */}
      <p aria-hidden className="mx-auto mt-20 flex max-w-screen-2xl justify-between font-display text-[17vw] uppercase leading-[0.8] md:text-[15.5vw]">
        {LETTERS.map((letter, i) => (
          <span key={i} className="inline-block overflow-hidden">
            <motion.span
              className={`inline-block ${i < 3 ? 'text-signal' : ''}`}
              initial={reduce ? false : { y: '100%' }}
              whileInView={{ y: '0%' }}
              viewport={{ once: true, margin: '0px 0px -5% 0px' }}
              transition={{ duration: 1, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
            >
              {letter === ' ' ? ' ' : letter}
            </motion.span>
          </span>
        ))}
      </p>
      <p className="label mx-auto max-w-screen-2xl border-t border-ink-line py-6 text-mute">
        © {new Date().getFullYear()} NOT CLASSIC. {t('footer.rights')}
      </p>
    </footer>
  )
}
