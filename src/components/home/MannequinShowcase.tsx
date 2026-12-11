import { AnimatePresence, motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { Component, lazy, Suspense, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { SplitText } from '@/components/motion/SplitText'

// Three.js et les modèles ne sont téléchargés qu'à l'approche de la section
const ShowcaseCanvas = lazy(() => import('./ShowcaseCanvas'))
const POSTER = '/models/poster.webp'
const STEPS = ['step1', 'step2', 'step3'] as const

/** Sans WebGL (ou si le modèle échoue), l'image fixe reste affichée : la section ne casse jamais la page. */
class Fallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <Poster /> : this.props.children
  }
}

function Poster() {
  return <img src={POSTER} alt="" loading="lazy" className="absolute inset-0 m-auto h-full w-full object-contain" />
}

/**
 * Le Studio raconté par le scroll : la section s'épingle, le mannequin 3D tourne au rythme du défilement et change de
 * pièce, de couleur et de design à chaque étape.
 */
export function MannequinShowcase() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const near = useInView(ref, { once: true, margin: '120% 0px' })
  const visible = useInView(ref, { margin: '10% 0px' })
  const [step, setStep] = useState(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (p) => setStep(Math.min(STEPS.length - 1, Math.max(0, Math.floor(p * STEPS.length)))))
  const wordX = useTransform(scrollYProgress, [0, 1], ['8%', reduce ? '8%' : '-55%'])

  return (
    <section ref={ref} aria-labelledby="home-studio" className={`relative border-t border-ink-line ${reduce ? '' : 'h-[340vh]'}`}>
      <div className={`${reduce ? 'relative' : 'sticky top-0'} h-dvh overflow-hidden`}>
        <motion.p aria-hidden style={{ x: wordX }} className="absolute top-[14%] whitespace-nowrap font-display text-[30vw] uppercase leading-none text-transparent [-webkit-text-stroke:1px_rgba(255,255,255,0.16)] md:top-1/2 md:-translate-y-1/2 md:text-[24vw]">
          {t('home.studioTitle')} — {t('home.studioTitle')}
        </motion.p>
        {/* Halo : détache la silhouette sombre du fond noir */}
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(255,255,255,0.2),rgba(255,255,255,0.05)_38%,transparent_62%)] md:bg-[radial-gradient(ellipse_at_66%_48%,rgba(255,255,255,0.22),rgba(255,255,255,0.05)_36%,transparent_60%)]" />

        <div role="img" aria-label={t('home.mannequin.label')} className="absolute inset-x-0 top-0 h-[68%] md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-[68%]">
          {reduce || !near ? (
            <Poster />
          ) : (
            <Fallback>
              <Suspense fallback={<Poster />}>
                <ShowcaseCanvas progress={scrollYProgress} step={step} active={visible} />
              </Suspense>
            </Fallback>
          )}
        </div>

        <div className="pointer-events-none relative mx-auto flex h-full max-w-screen-2xl flex-col justify-end bg-gradient-to-t from-ink via-ink/70 via-25% to-transparent to-50% px-5 pb-10 md:justify-center md:bg-none md:px-10 md:pb-0">
          <div className="pointer-events-auto max-w-lg">
            <SplitText as="h2" text={t('home.studioTitle')} className="text-5xl md:text-7xl xl:text-8xl" />
            <span id="home-studio" className="sr-only">{t('home.studioTitle')}</span>
            <ol className="mt-6 md:mt-12">
              {STEPS.map((key, i) => (
                <li key={key} className="border-t border-paper/15 py-3 md:py-5">
                  <p className={`flex items-baseline gap-4 font-display text-xl uppercase transition-colors duration-700 md:text-3xl ${i === step || reduce ? 'text-paper' : 'text-paper/35'}`}>
                    <span className={`label w-6 ${i === step ? 'text-signal' : ''}`}>{i + 1}</span>
                    {t(`home.mannequin.${key}`)}
                  </p>
                  <AnimatePresence initial={false}>
                    {(i === step || reduce) && (
                      <motion.p
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden pl-10 text-sm text-paper/70 md:text-base"
                      >
                        {t(`home.mannequin.${key}Body`)}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </li>
              ))}
            </ol>
            <Link to="/studio" className="btn-signal mt-5 md:mt-10" data-cursor={t('home.view')}>
              {t('home.studioCta')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
