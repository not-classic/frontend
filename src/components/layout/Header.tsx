import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { prefetchPage } from '@/app/pages'
import { RollText } from '@/components/motion/RollText'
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
  // Le header s'efface quand on descend (plein écran pour les images) et revient dès qu'on remonte
  const [hidden, setHidden] = useState(false)
  const { scrollY } = useScroll()
  const [openAt, setOpenAt] = useState<string | null>(null)
  // Le menu mobile se ferme de lui-même dès que l'URL change
  const open = openAt === location.pathname

  useMotionValueEvent(scrollY, 'change', (y) => {
    const delta = y - (scrollY.getPrevious() ?? 0)
    setScrolled(y > 24)
    if (y < 120) setHidden(false)
    else if (Math.abs(delta) > 4) setHidden(delta > 0)
  })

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
      onFocusCapture={() => setHidden(false)}
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,translate] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        scrolled || open ? 'bg-ink/95 backdrop-blur-sm' : 'bg-transparent'
      } ${hidden && !open ? '-translate-y-full' : ''}`}
    >
      <a
        href="#main"
        className="label sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-signal focus:p-3"
      >
        {t('nav.skipToContent')}
      </a>
      <div className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between px-5 md:h-20 md:px-10">
        <Link to="/" aria-label={t('nav.homeLink')} className="shrink-0">
          <img src="/brand/logo-white.webp" alt="NOT CLASSIC" width={1101} height={659} className="h-9 w-auto md:h-11" />
        </Link>

        <nav aria-label={t('nav.main')} className="hidden xl:block">
          <ul className="flex items-center gap-7 2xl:gap-9">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onPointerEnter={() => prefetchPage(item.to)}
                  onFocus={() => prefetchPage(item.to)}
                  className={({ isActive }) =>
                    `label relative flex py-2 tracking-[0.16em] transition-colors duration-500 ${
                      isActive ? 'text-paper' : 'text-mute hover:text-paper'
                    } after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-signal after:transition-transform after:duration-700 ${
                      isActive ? 'after:scale-x-100' : 'after:scale-x-0 hover:after:scale-x-100'
                    }`
                  }
                >
                  <RollText text={t(item.key)} />
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-6">
          <LanguageSwitch />
          <AccountLink />
          <button
            type="button"
            onClick={openCart}
            aria-haspopup="dialog"
            aria-label={t('nav.cartCount', { count: cartCount })}
            className="label whitespace-nowrap transition-colors hover:text-signal max-sm:tracking-[0.1em]"
          >
            <RollText text={t('nav.cart')} className="align-bottom" /> <span className={cartCount > 0 ? 'text-signal' : 'text-mute'}>({cartCount})</span>
          </button>
          <button
            type="button"
            className="label xl:hidden max-sm:tracking-[0.1em]"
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
            className="absolute inset-x-0 top-full z-40 flex h-[calc(100dvh-100%)] min-h-[calc(100dvh-4rem)] overflow-y-auto flex-col justify-between bg-ink px-5 pb-10 pt-8 xl:hidden"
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
                      `font-display text-[clamp(2rem,11vw,3rem)] uppercase leading-none ${isActive ? 'text-signal' : 'text-paper'}`
                    }
                  >
                    {t(item.key)}
                  </NavLink>
                </motion.li>
              ))}
            </ul>
            <p className="label text-mute">{t('brand.slogan')}</p>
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
          <span className="hidden sm:block"><RollText text={t('nav.signIn')} /></span>
        </>
      )}
    </NavLink>
  )
}
