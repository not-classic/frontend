import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Reveal } from '@/components/motion/Reveal'
import { ProductCard } from '@/components/shop/ProductCard'
import { useHome, type Collection } from '@/lib/api/catalog'

const EASE = [0.22, 1, 0.36, 1] as const
const FALLBACK_HERO = '/brand/hero.webp'

export default function HomePage() {
  const { t } = useTranslation()
  const { data: home } = useHome()

  return (
    <>
      <Hero type={home?.hero.type ?? 'IMAGE'} mediaUrl={home?.hero.mediaUrl || FALLBACK_HERO} posterUrl={home?.hero.posterUrl} />

      {home && home.collections.length > 0 && (
        <section aria-labelledby="home-collections" className="mx-auto max-w-screen-2xl px-5 py-24 md:px-10 md:py-36">
          <Reveal className="mb-12 flex items-end justify-between gap-6 md:mb-16">
            <h2 id="home-collections" className="text-5xl md:text-7xl">
              {t('home.latestCollections')}
            </h2>
            <Link to="/shop" className="label shrink-0 text-mute transition-colors hover:text-paper">
              {t('home.seeAll')} →
            </Link>
          </Reveal>
          <div className="grid gap-5 md:grid-cols-3">
            {home.collections.map((c, i) => (
              <Reveal key={c.id} delay={i * 0.12}>
                <CollectionTile collection={c} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {home && home.exclusives.length > 0 && (
        <section aria-labelledby="home-exclusives" className="border-t border-ink-line">
          <div className="mx-auto max-w-screen-2xl px-5 py-24 md:px-10 md:py-36">
            <Reveal className="mb-12 md:mb-16">
              <p className="label mb-4 text-signal">{t('home.exclusivesIntro')}</p>
              <h2 id="home-exclusives" className="text-5xl md:text-7xl">
                {t('home.exclusives')}
              </h2>
            </Reveal>
            <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
              {home.exclusives.map((p, i) => (
                <Reveal key={p.id} delay={(i % 4) * 0.08}>
                  <ProductCard product={p} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <section aria-labelledby="home-philosophy" className="border-t border-ink-line">
        <div className="mx-auto grid max-w-screen-2xl gap-12 px-5 py-28 md:grid-cols-2 md:px-10 md:py-44">
          <Reveal>
            <p className="label mb-6 text-signal">{t('home.philosophy')}</p>
            <h2 id="home-philosophy" className="text-5xl md:text-8xl">
              {home?.philosophy.title ?? t('brand.slogan')}
            </h2>
          </Reveal>
          <Reveal delay={0.2} className="self-end">
            {home?.philosophy.body && <p className="max-w-md text-lg leading-relaxed text-mute">{home.philosophy.body}</p>}
            <Link to="/mindset" className="btn-ghost mt-10">
              {t('nav.mindset')}
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  )
}

/** Hero plein écran (EF-01) : photo ou vidéo de campagne, accroche, CTA. Parallaxe douce au scroll. */
function Hero({ type, mediaUrl, posterUrl }: { type: 'IMAGE' | 'VIDEO'; mediaUrl: string; posterUrl?: string }) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '18%'])

  return (
    <section ref={ref} className="relative flex min-h-dvh items-end overflow-hidden">
      <motion.div className="absolute inset-0" style={{ y }}>
        {type === 'VIDEO' && !reduce ? (
          <video
            className="h-full w-full object-cover"
            src={mediaUrl}
            poster={posterUrl}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
          />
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
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/10 md:bg-gradient-to-r md:from-ink md:via-ink/70 md:to-transparent" />

      <div className="relative mx-auto w-full max-w-screen-2xl px-5 pb-16 md:px-10 md:pb-24">
        <motion.h1
          className="max-w-4xl text-[14vw] md:text-[8vw] xl:text-[8.5rem]"
          initial={reduce ? false : { opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.4, ease: EASE }}
        >
          {t('brand.tagline')}
        </motion.h1>
        <motion.div
          className="mt-10 flex flex-wrap items-center gap-6"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, delay: 0.6, ease: EASE }}
        >
          <Link to="/shop" className="btn-signal">
            {t('home.explore')}
          </Link>
          <p className="label text-paper/70">{t('brand.slogan')}</p>
        </motion.div>
      </div>
    </section>
  )
}

function CollectionTile({ collection }: { collection: Collection }) {
  const { t } = useTranslation()
  const badge =
    collection.type === 'LIMITED_EDITION' ? t('product.limited') : collection.type === 'SPECIAL' ? t('product.special') : null
  return (
    <Link to={`/shop?collection=${collection.slug}`} className="group relative block aspect-[3/4] overflow-hidden bg-ink-soft">
      {collection.coverMediaUrl && (
        <img
          src={collection.coverMediaUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
        />
      )}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-6">
        {badge && (
          <p className={`label mb-3 ${collection.type === 'LIMITED_EDITION' ? 'text-signal' : 'text-paper/70'}`}>{badge}</p>
        )}
        <h3 className="text-4xl">{collection.name}</h3>
        {collection.description && <p className="mt-3 max-w-xs text-sm text-paper/70">{collection.description}</p>}
        <span className="label mt-5 inline-block border-b border-paper/50 pb-1 transition-colors group-hover:border-signal">
          {t('home.discover')}
        </span>
      </div>
    </Link>
  )
}
