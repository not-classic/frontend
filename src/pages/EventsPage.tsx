import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Marquee } from '@/components/motion/Marquee'
import { ParallaxImage } from '@/components/motion/ParallaxImage'
import { Reveal } from '@/components/motion/Reveal'
import { SplitText } from '@/components/motion/SplitText'
import { Price } from '@/components/shop/Price'
import { formatEventDate, useEvents, type EventSummary } from '@/lib/api/events'

/** OUR EVENTS : la communauté NOT CLASSIC en vrai. Événements à venir puis passés. */
export default function EventsPage() {
  const { t } = useTranslation()
  const { data: events, isPending, isError } = useEvents()

  useEffect(() => {
    document.title = 'OUR EVENTS — NOT CLASSIC'
    return () => {
      document.title = 'NOT CLASSIC — Think different. Wear different.'
    }
  }, [])

  const upcoming = events?.filter((e) => !e.past) ?? []
  const past = events?.filter((e) => e.past) ?? []
  const [headline, ...others] = upcoming

  return (
    <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 md:px-10 md:pt-44">
      <header className="mb-16 md:mb-24">
        <p className="label mb-6 text-signal">{t('events.eyebrow')}</p>
        <SplitText text="OUR EVENTS" className="text-[18vw] leading-[0.85] md:text-[11rem]" trigger="mount" />
        <p className="mt-8 max-w-xl text-lg text-mute">{t('events.intro')}</p>
      </header>

      {isPending && <div className="aspect-[16/9] animate-pulse bg-ink-soft" />}
      {isError && <p className="text-signal">{t('common.error')}</p>}
      {events && upcoming.length === 0 && <p className="border-y border-ink-line py-16 text-center text-mute">{t('events.none')}</p>}

      {headline && <HeadlineEvent event={headline} />}

      {others.length > 0 && (
        <section className="mt-24">
          <h2 className="label mb-8 text-mute">{t('events.upcoming')}</h2>
          <ul className="grid gap-10 md:grid-cols-2">
            {others.map((e, i) => (
              <li key={e.id}>
                <Reveal delay={i * 0.08}>
                  <EventCard event={e} />
                </Reveal>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="-mx-5 my-24 border-y border-ink-line py-6 md:-mx-10">
        <Marquee items={['NOT EVERYONE IS BUILT TO BE CLASSIC', 'OUR EVENTS', 'JOIN THE MINDSET']} />
      </div>

      {past.length > 0 && (
        <section>
          <h2 className="label mb-8 text-mute">{t('events.past')}</h2>
          <ul className="divide-y divide-ink-line border-y border-ink-line">
            {past.map((e) => (
              <li key={e.id}>
                <Link to={`/events/${e.slug}`} className="group flex flex-wrap items-baseline justify-between gap-4 py-6">
                  <span className="font-display text-3xl uppercase text-mute transition-colors group-hover:text-paper md:text-5xl">{e.title}</span>
                  <span className="label text-mute">
                    <EventDate iso={e.startsAt} withTime={false} /> · {e.city}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function EventDate({ iso, withTime = true }: { iso: string; withTime?: boolean }) {
  const { i18n } = useTranslation()
  return <time dateTime={iso}>{formatEventDate(iso, i18n.resolvedLanguage ?? 'fr', withTime)}</time>
}

function Availability({ event }: { event: EventSummary }) {
  const { t } = useTranslation()
  if (event.status === 'CANCELLED') return <span className="label text-signal">{t('events.cancelled')}</span>
  if (event.soldOut) return <span className="label text-signal">{t('events.soldOut')}</span>
  if (!event.onSale) return <span className="label text-mute">{t('events.salesSoon')}</span>
  return event.fromPrice ? (
    <span className="label text-paper">
      {t('events.from')} <Price money={event.fromPrice} />
    </span>
  ) : null
}

/** Le prochain événement, en grand : visuel plein cadre, compte à rebours. */
function HeadlineEvent({ event }: { event: EventSummary }) {
  const { t } = useTranslation()
  return (
    <Link to={`/events/${event.slug}`} className="group relative block overflow-hidden">
      <ParallaxImage
        src={event.coverImageUrl ?? '/brand/hero.webp'}
        wrapperClassName="aspect-[4/5] bg-ink-soft md:aspect-[16/8]"
        className="opacity-70 transition-opacity duration-700 group-hover:opacity-90"
        strength={8}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-6 md:p-12">
        <p className="label mb-4 text-signal">{t('events.next')}</p>
        <h2 className="font-display text-5xl uppercase leading-[0.9] md:text-8xl">{event.title}</h2>
        {event.subtitle && <p className="mt-4 max-w-xl text-mute">{event.subtitle}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
          <span className="label">
            <EventDate iso={event.startsAt} /> · {event.venueName}, {event.city}
          </span>
          <Availability event={event} />
        </div>
        <Countdown iso={event.startsAt} />
        <span className="btn-signal pointer-events-auto mt-8 inline-flex">{t('events.getTickets')}</span>
      </div>
    </Link>
  )
}

function EventCard({ event }: { event: EventSummary }) {
  return (
    <Link to={`/events/${event.slug}`} className="group block">
      <div className="aspect-[4/3] overflow-hidden bg-ink-soft">
        {event.coverImageUrl && (
          <img
            src={event.coverImageUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover opacity-80 transition duration-700 group-hover:scale-[1.03] group-hover:opacity-100"
          />
        )}
      </div>
      <p className="label mt-5 text-mute">
        <EventDate iso={event.startsAt} /> · {event.city}
      </p>
      <h3 className="mt-2 font-display text-4xl uppercase transition-colors group-hover:text-signal">{event.title}</h3>
      <div className="mt-3">
        <Availability event={event} />
      </div>
    </Link>
  )
}

/** Jours · heures · minutes avant le début (statique si prefers-reduced-motion). */
function Countdown({ iso }: { iso: string }) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const [now] = useState(() => Date.now())
  const diff = Math.max(0, new Date(iso).getTime() - now)
  const days = Math.floor(diff / 86_400_000)
  const hours = Math.floor((diff % 86_400_000) / 3_600_000)
  if (diff === 0) return null
  return (
    <motion.p
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, delay: 0.4 }}
      className="mt-6 font-display text-3xl uppercase text-paper md:text-4xl"
    >
      J-{days} <span className="text-mute">·</span> {t('events.hoursLeft', { count: hours })}
    </motion.p>
  )
}
