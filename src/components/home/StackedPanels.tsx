import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { SplitText } from '@/components/motion/SplitText'

const PANELS = [
  { key: 'scarves', image: '/brand/lookbook/scarves.webp', to: '/shop?category=foulards', fit: 'object-cover object-[50%_18%]', tone: 'bg-[#1a1411]' },
  { key: 'caps', image: '/brand/lookbook/caps-tall.webp', to: '/shop?category=casquettes', fit: 'object-cover object-center', tone: 'bg-ink-soft' },
  { key: 'hoodies', image: '/brand/lookbook/crew.webp', to: '/shop?category=hoodies-sweats', fit: 'object-cover object-[50%_38%]', tone: 'bg-[#190c0d]' },
] as const

/**
 * Cartes plein écran qui s'empilent : chacune reste collée en haut, recule et s'assombrit pendant que la suivante la
 * recouvre. Présente les nouveautés (foulards, casquettes, hoodies et blouson).
 */
export function StackedPanels() {
  const { t } = useTranslation()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  return (
    <section ref={ref} aria-label={t('home.newIn')} className="relative">
      {PANELS.map((panel, i) => (
        <Panel key={panel.key} panel={panel} index={i} progress={scrollYProgress} />
      ))}
    </section>
  )
}

function Panel({ panel, index, progress }: { panel: (typeof PANELS)[number]; index: number; progress: MotionValue<number> }) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const last = index === PANELS.length - 1
  const step = 1 / (PANELS.length - 1)
  const range = [index * step, Math.min(1, (index + 1) * step)]
  const scale = useTransform(progress, range, [1, last || reduce ? 1 : 0.9])
  const shade = useTransform(progress, range, [0, last || reduce ? 0 : 0.65])
  const imageY = useTransform(progress, [(index - 1) * step, (index + 1) * step], reduce ? ['0%', '0%'] : ['-9%', '9%'])

  return (
    <div className={reduce ? '' : 'sticky top-0 h-dvh'}>
      <motion.article style={{ scale }} className={`relative grid h-dvh origin-top grid-rows-[1.25fr_1fr] overflow-hidden md:grid-cols-[1.15fr_1fr] md:grid-rows-1 ${panel.tone}`}>
        <div className={`relative overflow-hidden ${index % 2 === 1 ? 'md:order-2' : ''}`}>
          <motion.img
            src={panel.image}
            alt={t(`home.panels.${panel.key}.alt`)}
            loading="lazy"
            decoding="async"
            style={{ y: imageY, scale: 1.2 }}
            className={`h-full w-full ${panel.fit}`}
          />
        </div>
        <div className="flex flex-col justify-center px-5 py-8 md:px-14 xl:px-20">
          <p aria-hidden className="label mb-5 text-signal">
            {String(index + 1).padStart(2, '0')} / {String(PANELS.length).padStart(2, '0')}
          </p>
          <SplitText as="h2" text={t(`home.panels.${panel.key}.title`)} className="text-5xl md:text-7xl xl:text-8xl" />
          <p className="mt-5 max-w-md text-paper/75 md:mt-8 md:text-lg">{t(`home.panels.${panel.key}.body`)}</p>
          <Link to={panel.to} className="btn-ghost mt-7 self-start md:mt-10" data-cursor={t('home.view')}>
            {t(`home.panels.${panel.key}.cta`)}
          </Link>
        </div>
        <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-ink" style={{ opacity: shade }} />
      </motion.article>
    </div>
  )
}
