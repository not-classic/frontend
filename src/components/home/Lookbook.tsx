import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

/**
 * Fenêtre qui s'ouvre au scroll : la photo de nuit, d'abord cadrée au centre entre « NOT » et « CLASSIC », grandit
 * jusqu'à occuper tout l'écran pendant que les deux mots s'écartent. Un seul clip-path animé (composé par le GPU).
 */
export function Lookbook() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 })

  const insetY = useTransform(p, [0, 0.62], [22, 0])
  const insetX = useTransform(p, [0, 0.62], [34, 0])
  const clipPath = useTransform([insetY, insetX], ([y, x]: number[]) => `inset(${y}% ${x}% ${y}% ${x}%)`)
  const imageScale = useTransform(p, [0, 1], [1.35, 1.02])
  const left = useTransform(p, [0, 0.55], ['0vw', '-62vw'])
  const right = useTransform(p, [0, 0.55], ['0vw', '62vw'])
  const veil = useTransform(p, [0.55, 0.8], [0, 1])
  const textY = useTransform(p, [0.6, 0.85], [60, 0])

  const caption = (
    <>
      <h2 id="home-lookbook" className="max-w-3xl text-5xl md:text-8xl">{t('home.lookbookTitle')}</h2>
      <p className="mt-5 max-w-md text-paper/80 md:text-lg">{t('home.lookbookBody')}</p>
      <Link to="/shop?category=hoodies-sweats" className="btn-signal mt-8" data-cursor={t('home.view')}>
        {t('home.lookbookCta')}
      </Link>
    </>
  )
  const image = (
    <picture>
      <source media="(max-width: 767px)" srcSet="/brand/lookbook/street-sm.webp" />
      <img src="/brand/lookbook/street.webp" alt={t('home.lookbookAlt')} loading="lazy" decoding="async" className="h-full w-full object-cover object-[50%_52%]" />
    </picture>
  )

  if (reduce) {
    return (
      <section aria-labelledby="home-lookbook" className="relative h-dvh overflow-hidden [&_picture]:absolute [&_picture]:inset-0">
        {image}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 px-5 pb-14 md:px-10">{caption}</div>
      </section>
    )
  }
  return (
    <section ref={ref} aria-labelledby="home-lookbook" className="relative h-[260vh]">
      <div className="sticky top-0 h-dvh overflow-hidden">
        <motion.div className="absolute inset-0 will-change-[clip-path]" style={{ clipPath }}>
          <motion.div className="h-full w-full" style={{ scale: imageScale }}>{image}</motion.div>
          <motion.div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" style={{ opacity: veil }} />
        </motion.div>
        <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center gap-[4vw] font-display text-[16.5vw] uppercase leading-none mix-blend-difference md:text-[17vw]">
          <motion.span style={{ x: left }}>{t('home.lookbookLeft')}</motion.span>
          <motion.span style={{ x: right }}>{t('home.lookbookRight')}</motion.span>
        </div>
        <motion.div className="absolute inset-x-0 bottom-0 mx-auto max-w-screen-2xl px-5 pb-14 md:px-10 md:pb-20" style={{ opacity: veil, y: textY }}>
          {caption}
        </motion.div>
      </div>
    </section>
  )
}
