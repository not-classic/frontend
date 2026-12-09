import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { lockScroll, unlockScroll } from '@/components/motion/smoothScroll'
import { useCartDrawer, useCartStore } from '@/stores/cartStore'
import { useAuthStore } from '@/stores/authStore'
import { LanguageSwitch } from './LanguageSwitch'
import { NAV_ITEMS } from './navItems'

export function Header() {
  const { t } = useTranslation()
  const location = useLocation()
  const reduce = useReducedMotion()
  const cartCount = useCartStore((s) => s.lines.reduce((sum, l) => sum + l.quantity, 0))
  const openCart = useCartDrawer((s) => s.openCart)
  const [scrolled, setScrolled] = useState(false)
  const [openAt, setOpenAt] = useState<string | null>(null)
  // Le menu mobile se ferme de lui-même dès que l'URL change
  const open = openAt === location.pathname

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    lockScroll()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenAt(null)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      unlockScroll()
    }
  }, [open])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-700 ${
        scrolled || open ? 'bg-ink/95 backdrop-blur-sm' : 'bg-transparent'
      }`}
    >
      <a
        href="#main"
        className="label sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-signal focus:p-3"
      >
        {t('nav.skipToContent')}
      </a>
      <div className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between px-5 md:h-20 md:px-10">
        <Link to="/" aria-label="NOT CLASSIC — HOME" className="shrink-0">
          <img src="/brand/logo-white.webp" alt="NOT CLASSIC" width={1101} height={659} className="h-9 w-auto md:h-11" />
        </Link>

        <nav aria-label={t('nav.main')} className="hidden lg:block">
          <ul className="flex items-center gap-10">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `label relative py-2 transition-colors duration-500 ${
                      isActive ? 'text-paper' : 'text-mute hover:text-paper'
                    } after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-signal after:transition-transform after:duration-700 ${
                      isActive ? 'after:scale-x-100' : 'after:scale-x-0 hover:after:scale-x-100'
                    }`
                  }
                >
                  {t(item.key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-6">
          <LanguageSwitch className="hidden lg:flex" />
          <AccountLink />
          <button
            type="button"
            onClick={openCart}
            aria-haspopup="dialog"
            aria-label={t('nav.cartCount', { count: cartCount })}
            className="label transition-colors hover:text-signal"
          >
            {t('nav.cart')} <span className={cartCount > 0 ? 'text-signal' : 'text-mute'}>({cartCount})</span>
          </button>
          <button
            type="button"
            className="label lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpenAt(open ? null : location.pathname)}
          >
            {open ? t('nav.close') : t('nav.menu')}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-menu"
            aria-label={t('nav.mobile')}
            className="fixed inset-0 top-16 z-40 flex flex-col justify-between bg-ink px-5 pb-10 pt-8 lg:hidden"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <ul className="flex flex-col gap-4">
              {NAV_ITEMS.map((item, i) => (
                <motion.li
                  key={item.to}
                  initial={reduce ? false : { opacity: 0, x: -24 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.6, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] }}
                >
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `font-display text-5xl uppercase leading-none ${isActive ? 'text-signal' : 'text-paper'}`
                    }
                  >
                    {t(item.key)}
                  </NavLink>
                </motion.li>
              ))}
            </ul>
            <div className="flex items-end justify-between">
              <p className="label text-mute">{t('brand.slogan')}</p>
              <LanguageSwitch />
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}

/** Accès au compte client : « Connexion » ou l'initiale du client connecté (compte optionnel). */
function AccountLink() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const initial = (user?.firstName ?? user?.email ?? '').charAt(0).toUpperCase()
  return (
    <NavLink
      to="/compte"
      aria-label={user ? t('nav.myAccount') : t('nav.signIn')}
      className={({ isActive }) =>
        `label flex items-center gap-2 transition-colors ${isActive ? 'text-paper' : 'text-mute hover:text-paper'}`
      }
    >
      {user ? (
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-signal text-[0.7rem] tracking-normal text-paper">{initial}</span>
      ) : (
        <>
          <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
          </svg>
          <span className="hidden sm:inline">{t('nav.signIn')}</span>
        </>
      )}
    </NavLink>
  )
}
