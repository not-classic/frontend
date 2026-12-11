import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useSiteReady } from '@/app/loader'
import { Lookbook } from '@/components/home/Lookbook'
import { MannequinShowcase } from '@/components/home/MannequinShowcase'
import { StackedPanels } from '@/components/home/StackedPanels'
import { Marquee } from '@/components/motion/Marquee'
import { ParallaxImage } from '@/components/motion/ParallaxImage'
import { Reveal } from '@/components/motion/Reveal'
import { ScrollHighlight } from '@/components/motion/ScrollHighlight'
import { SplitText } from '@/components/motion/SplitText'
import { ProductCard } from '@/components/shop/ProductCard'
import { useLang, usePageTitle } from '@/i18n/live'
import { FALLBACK_HERO, useHome, type Collection, type ProductCard as ProductCardData } from '@/lib/api/catalog'

const EASE = [0.22, 1, 0.36, 1] as const

export default function HomePage() {
  const { t } = useTranslation()
  const { data: home } = useHome()
  const lang = useLang()
  usePageTitle()

  return (
    <>
      <Hero type={home?.hero.type ?? 'IMAGE'} mediaUrl={home?.hero.mediaUrl || FALLBACK_HERO} posterUrl={home?.hero.posterUrl} />

      <section aria-label={t('brand.slogan')} className="border-y border-ink-line py-6 md:py-10">
        <Marquee
          items={[t('brand.think'), t('brand.wear'), t('brand.tagline').replace(/\.$/, '')]}
          className="font-display text-6xl uppercase leading-none md:text-[9rem]"
        />
      </section>

      <Lookbook />

      {/* Manifeste : le texte s'allume mot à mot au fil du scroll */}
      <section aria-labelledby="home-manifesto" className="mx-auto max-w-screen-2xl px-5 py-32 md:px-10 md:py-48">
        <p id="home-manifesto" className="label mb-10 text-signal">{t('home.philosophy')}</p>
        <ScrollHighlight
          key={lang}
          text={home?.philosophy.body ?? t('mindset.intro')}
          className="max-w-6xl font-display text-4xl uppercase leading-[1.05] md:text-7xl"
        />
        <Reveal delay={0.1} className="mt-14">
          <Link to="/mindset" className="btn-ghost" data-cursor={t('home.view')}>
            {t('nav.mindset')}
          </Link>
        </Reveal>
      </section>

      <StackedPanels />

      {home && home.collections.length > 0 && (
        <section aria-labelledby="home-collections" className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 md:pt-48 md:px-10 md:pb-48">
          <div className="mb-12 flex items-end justify-between gap-6 md:mb-20">
            <SplitText as="h2" text={t('home.latestCollections')} className="text-5xl md:text-8xl" />
            <Link to="/shop" className="label shrink-0 text-mute transition-colors hover:text-paper">
              {t('home.seeAll')} →
            </Link>
          </div>
          <span id="home-collections" className="sr-only">{t('home.latestCollections')}</span>
          <div className="grid gap-5 md:grid-cols-3 md:gap-6">
            {home.collections.map((c) => (
              <div key={c.id}>
                <CollectionTile collection={c} />
              </div>
            ))}
          </div>
        </section>
      )}

      {home && home.exclusives.length > 0 && <Exclusives products={home.exclusives} />}

      <MannequinShowcase />
    </>
  )
}

/** Hero plein écran (EF-01) : l'image se pose, l'accroche se révèle mot à mot, puis parallaxe et fondu au scroll. */
function Hero({ type, mediaUrl, posterUrl }: { type: 'IMAGE' | 'VIDEO'; mediaUrl: string; posterUrl?: string }) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const ready = useSiteReady()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '30%'])
  const scale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.15])
  const darken = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 0.6])
  const textY = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '-40%'])

  return (
    <section ref={ref} className="relative flex min-h-dvh items-end overflow-hidden">
      <motion.div className="absolute inset-0" style={{ y, scale }}>
        <motion.div
          className="h-full w-full"
          initial={reduce ? false : { scale: 1.25 }}
          animate={ready ? { scale: 1 } : undefined}
          transition={{ duration: 2.2, ease: EASE }}
        >
          {type === 'VIDEO' && !reduce ? (
            <video className="h-full w-full object-cover" src={mediaUrl} poster={posterUrl} autoPlay muted loop playsInline preload="metadata" />
          ) : (
            <img
              src={type === 'VIDEO' ? (posterUrl ?? FALLBACK_HERO) : mediaUrl}
              alt=""
              // React 18 ne connaît pas fetchPriority : on passe l'attribut HTML natif (LCP)
              {...{ fetchpriority: 'high' }}
              decoding="async"
              className="h-full w-full object-cover object-[50%_25%] md:object-[70%_25%]"
            />
          )}
        </motion.div>
      </motion.div>
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/10 md:bg-gradient-to-r md:from-ink md:via-ink/70 md:to-transparent" />
      <motion.div aria-hidden className="absolute inset-0 bg-ink" style={{ opacity: darken }} />

      <motion.div className="relative mx-auto w-full max-w-screen-2xl px-5 pb-16 md:px-10 md:pb-24" style={{ y: textY }}>
        <motion.p
          className="label mb-6 text-paper/70"
          initial={reduce ? false : { opacity: 0, x: -20 }}
          animate={ready ? { opacity: 1, x: 0 } : undefined}
          transition={{ duration: 1, delay: 0.2, ease: EASE }}
        >
          <span className="mr-3 inline-block h-px w-10 bg-signal align-middle" />
          {t('home.edition')}
        </motion.p>
        <SplitText text={t('brand.tagline')} className="max-w-5xl text-[12.5vw] leading-[1] md:text-[7vw] xl:text-[7.4rem]" trigger="mount" delay={0.15} stagger={0.06} />
        <motion.div
          className="mt-10 flex flex-wrap items-center gap-6"
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={ready ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 1, delay: 0.7, ease: EASE }}
        >
          <Link to="/shop" className="btn-signal" data-cursor={t('home.view')}>
            {t('home.explore')}
          </Link>
          <p className="label text-paper/70">{t('brand.slogan')}</p>
        </motion.div>
      </motion.div>

      {/* Indicateur de défilement */}
      <div aria-hidden className="absolute bottom-8 right-5 hidden flex-col items-center gap-3 md:flex md:right-10">
        <span className="label rotate-90 text-[0.6rem] text-paper/60 [writing-mode:vertical-rl]">{t('home.scroll')}</span>
        <span className="relative block h-16 w-px overflow-hidden bg-paper/20">
          {!reduce && (
            <motion.span
              className="absolute inset-x-0 top-0 h-1/2 bg-signal"
              animate={{ y: ['-100%', '200%'] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </span>
      </div>
    </section>
  )
}

function CollectionTile({ collection }: { collection: Collection }) {
  const { t } = useTranslation()
  const badge = collection.type === 'LIMITED_EDITION' ? t('product.limited') : collection.type === 'SPECIAL' ? t('product.special') : null
  return (
    <Link to={`/shop?collection=${collection.slug}`} className="group relative block" data-cursor={t('home.view')}>
      {collection.coverMediaUrl ? (
        <ParallaxImage src={collection.coverMediaUrl} loading="lazy" decoding="async" wrapperClassName="aspect-[3/4] bg-ink-soft" strength={8} />
      ) : (
        <div className="aspect-[3/4] bg-ink-soft" />
      )}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/10 to-transparent transition-opacity duration-700 group-hover:opacity-70" />
      <div className="absolute inset-x-0 bottom-0 p-6">
        {badge && <p className={`label mb-3 ${collection.type === 'LIMITED_EDITION' ? 'text-signal' : 'text-paper/70'}`}>{badge}</p>}
        <h3 className="text-4xl transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2">{collection.name}</h3>
        {collection.description && <p className="mt-3 max-w-xs text-sm text-paper/70">{collection.description}</p>}
      </div>
    </Link>
  )
}

/**
 * Pièces exclusives : sur desktop, la section s'épingle et défile horizontalement au rythme du scroll vertical ;
 * sur mobile (ou animations réduites), grille classique.
 */
function Exclusives({ products }: { products: ProductCardData[] }) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const section = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  // Le mode (épinglé ou grille) dépend de l'écran, jamais de la mesure : la piste n'existe que dans le mode épinglé
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  const [distance, setDistance] = useState(0)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] })
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance])

  useLayoutEffect(() => {
    const measure = () => {
      setWide(window.matchMedia('(min-width: 768px)').matches)
      setDistance(track.current ? Math.max(0, track.current.scrollWidth - window.innerWidth) : 0)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [products.length, wide])

  const header = (
    <div className="mb-12 px-5 md:px-10">
      <p className="label mb-4 text-signal">{t('home.exclusivesIntro')}</p>
      <SplitText as="h2" text={t('home.exclusives')} className="text-5xl md:text-8xl" />
    </div>
  )
  if (reduce || !wide) {
    return (
      <section aria-label={t('home.exclusives')} className="border-t border-ink-line py-24 md:py-36">
        <div className="mx-auto max-w-screen-2xl">
          {header}
          <div className="grid grid-cols-2 gap-x-4 gap-y-12 px-5 md:grid-cols-3 md:gap-x-6 md:px-10 xl:grid-cols-4">
            {products.map((p, i) => (
              <Reveal key={p.id} delay={(i % 4) * 0.08}>
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    )
  }
  return (
    <section ref={section} aria-label={t('home.exclusives')} className="relative border-t border-ink-line" style={{ height: `calc(100vh + ${distance}px)` }}>
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        {header}
        <motion.div ref={track} style={{ x }} className="flex w-max gap-6 px-10">
          {products.map((p) => (
            <div key={p.id} className="w-[28vw] min-w-[320px]">
              <ProductCard product={p} />
            </div>
          ))}
          <Link to="/shop?exclusive=true" className="flex w-[28vw] min-w-[320px] items-center justify-center border border-ink-line font-display text-5xl uppercase transition-colors hover:border-signal hover:text-signal">
            {t('home.seeAll')} →
          </Link>
        </motion.div>
      </div>
    </section>
  )
}

