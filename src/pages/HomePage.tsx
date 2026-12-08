import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Reveal } from '@/components/motion/Reveal'

/** Squelette HOME (Sprint 0). Hero vidéo/photo, collections et exclusivités branchés sur GET /home au Sprint 1. */
export default function HomePage() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const ease = [0.22, 1, 0.36, 1] as const

  return (
    <>
      <section className="relative flex min-h-dvh items-end overflow-hidden px-5 pb-16 md:px-10 md:pb-24">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_20%,#1f1f1f_0%,#111111_60%)]" />
        <div className="relative mx-auto w-full max-w-screen-2xl">
          <motion.h1
            className="max-w-5xl text-[13vw] md:text-[9vw] xl:text-[8.5rem]"
            initial={reduce ? false : { opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, ease }}
          >
            {t('brand.tagline')}
          </motion.h1>
          <motion.div
            className="mt-10 flex flex-wrap items-center gap-6"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.2, delay: 0.6, ease }}
          >
            <Link to="/shop" className="btn-signal">
              {t('home.explore')}
            </Link>
            <p className="label text-mute">{t('brand.slogan')}</p>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto grid max-w-screen-2xl gap-16 px-5 py-32 md:grid-cols-2 md:px-10">
        <Reveal>
          <p className="label mb-6 text-signal">{t('home.philosophy')}</p>
          <h2 className="text-5xl md:text-7xl">THINK DIFFERENT.<br />WEAR DIFFERENT.</h2>
        </Reveal>
        <Reveal delay={0.2} className="self-end">
          <p className="max-w-md text-lg text-mute">{t('home.philosophyBody')}</p>
          <Link to="/mindset" className="btn-ghost mt-10">
            {t('nav.mindset')}
          </Link>
        </Reveal>
      </section>
    </>
  )
}
