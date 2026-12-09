import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Marquee } from '@/components/motion/Marquee'
import { ParallaxImage } from '@/components/motion/ParallaxImage'
import { Reveal } from '@/components/motion/Reveal'
import { ScrollHighlight } from '@/components/motion/ScrollHighlight'
import { SplitText } from '@/components/motion/SplitText'
import { ProductCard } from '@/components/shop/ProductCard'
import { useHome, type Collection, type ProductCard as ProductCardData } from '@/lib/api/catalog'
import { useStudioGarmentTypes } from '@/lib/api/studio'
import { GarmentThumb } from '@/studio/GarmentThumb'

const EASE = [0.22, 1, 0.36, 1] as const
const FALLBACK_HERO = '/brand/hero.webp'

export default function HomePage() {
  const { t } = useTranslation()
  const { data: home } = useHome()

  return (
    <>
      <Hero type={home?.hero.type ?? 'IMAGE'} mediaUrl={home?.hero.mediaUrl || FALLBACK_HERO} posterUrl={home?.hero.posterUrl} />

      <section aria-label={t('brand.slogan')} className="border-y border-ink-line py-6 md:py-10">
        <Marquee
          items={['THINK DIFFERENT', 'WEAR DIFFERENT', 'NOT EVERYONE IS BUILT TO BE CLASSIC']}
          className="font-display text-6xl uppercase leading-none md:text-[9rem]"
        />
      </section>

      {/* Manifeste : le texte s'allume mot à mot au fil du scroll */}
      <section aria-labelledby="home-manifesto" className="mx-auto max-w-screen-2xl px-5 py-32 md:px-10 md:py-48">
        <p id="home-manifesto" className="label mb-10 text-signal">{t('home.philosophy')}</p>
        <ScrollHighlight
          text={home?.philosophy.body ?? t('mindset.intro')}
          className="max-w-6xl font-display text-4xl uppercase leading-[1.05] md:text-7xl"
        />
        <Reveal delay={0.1} className="mt-14">
          <Link to="/mindset" className="btn-ghost" data-cursor={t('home.view')}>
            {t('nav.mindset')}
          </Link>
        </Reveal>
      </section>

      {home && home.collections.length > 0 && (
        <section aria-labelledby="home-collections" className="mx-auto max-w-screen-2xl px-5 pb-32 md:px-10 md:pb-48">
          <div className="mb-12 flex items-end justify-between gap-6 md:mb-20">
            <SplitText as="h2" text={t('home.latestCollections')} className="text-5xl md:text-8xl" />
            <Link to="/shop" className="label shrink-0 text-mute transition-colors hover:text-paper">
              {t('home.seeAll')} →
            </Link>
          </div>
          <span id="home-collections" className="sr-only">{t('home.latestCollections')}</span>
          <div className="grid gap-5 md:grid-cols-3 md:gap-6">
            {home.collections.map((c, i) => (
              <div key={c.id} className={i === 1 ? 'md:mt-24' : ''}>
                <CollectionTile collection={c} />
              </div>
            ))}
          </div>
        </section>
      )}

      {home && home.exclusives.length > 0 && <Exclusives products={home.exclusives} />}

      <StudioTeaser />
    </>
  )
}

/** Hero plein écran (EF-01) : l'image se pose, l'accroche se révèle mot à mot, puis parallaxe et fondu au scroll. */
function Hero({ type, mediaUrl, posterUrl }: { type: 'IMAGE' | 'VIDEO'; mediaUrl: string; posterUrl?: string }) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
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
          initial={reduce ? false : { scale: 1.25, filter: 'grayscale(1)' }}
          animate={{ scale: 1, filter: 'grayscale(0)' }}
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
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1, delay: 0.2, ease: EASE }}
        >
          <span className="mr-3 inline-block h-px w-10 bg-signal align-middle" />
          {t('home.edition')}
        </motion.p>
        <SplitText text={t('brand.tagline')} className="max-w-4xl text-[14vw] md:text-[8vw] xl:text-[8.5rem]" trigger="mount" delay={0.35} stagger={0.08} />
        <motion.div
          className="mt-10 flex flex-wrap items-center gap-6"
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 1.1, ease: EASE }}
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
  const [distance, setDistance] = useState(0)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] })
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance])

  useLayoutEffect(() => {
    const measure = () => {
      const wide = window.matchMedia('(min-width: 768px)').matches
      setDistance(wide && track.current ? Math.max(0, track.current.scrollWidth - window.innerWidth) : 0)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [products.length])

  const header = (
    <div className="mb-12 px-5 md:px-10">
      <p className="label mb-4 text-signal">{t('home.exclusivesIntro')}</p>
      <SplitText as="h2" text={t('home.exclusives')} className="text-5xl md:text-8xl" />
    </div>
  )
  if (reduce || distance === 0) {
    return (
      <section aria-label={t('home.exclusives')} className="border-t border-ink-line py-24 md:py-36">
        <div className="mx-auto max-w-screen-2xl">
          {header}
          <div ref={track} className="grid grid-cols-2 gap-x-4 gap-y-12 px-5 md:grid-cols-3 md:gap-x-6 md:px-10 xl:grid-cols-4">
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

/** Teaser du Custom Studio : deux lignes géantes qui glissent en sens inverse, vignettes des vêtements. */
function StudioTeaser() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const types = useStudioGarmentTypes()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const left = useTransform(scrollYProgress, [0, 1], ['10%', reduce ? '10%' : '-25%'])
  const right = useTransform(scrollYProgress, [0, 1], ['-30%', reduce ? '-30%' : '5%'])
  return (
    <section ref={ref} aria-labelledby="home-studio" className="overflow-hidden border-t border-ink-line py-28 md:py-44">
      <h2 id="home-studio" className="sr-only">{t('home.studioTitle')}</h2>
      <motion.p aria-hidden style={{ x: left }} className="whitespace-nowrap font-display text-[18vw] uppercase leading-[0.85] md:text-[13vw]">
        Custom Studio Custom
      </motion.p>
      <motion.p aria-hidden style={{ x: right }} className="whitespace-nowrap font-display text-[18vw] uppercase leading-[0.85] text-transparent [-webkit-text-stroke:1px_#fff] md:text-[13vw]">
        Not Classic Not Classic
      </motion.p>
      <div className="mx-auto mt-16 grid max-w-screen-2xl gap-12 px-5 md:grid-cols-[1fr_1.2fr] md:items-end md:px-10">
        <Reveal>
          <p className="max-w-md text-lg leading-relaxed text-mute">{t('home.studioBody')}</p>
          <Link to="/studio" className="btn-signal mt-10" data-cursor={t('home.view')}>
            {t('home.studioCta')}
          </Link>
        </Reveal>
        <div className="grid grid-cols-3 gap-3">
          {types.data?.slice(0, 3).map((g, i) => (
            <Reveal key={g.id} delay={0.1 * i}>
              <Link to="/studio" aria-label={`${t('home.studioTitle')} — ${g.name}`} className="block transition-transform duration-700 hover:-translate-y-2">
                <GarmentThumb type={g} />
                <p className="label mt-3 text-mute">{g.name}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
