import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { ParallaxImage } from '@/components/motion/ParallaxImage'
import { Reveal } from '@/components/motion/Reveal'
import { SplitText } from '@/components/motion/SplitText'
import { Price } from '@/components/shop/Price'
import { formatEventDate, useEvent, type EventDetail, type TicketTier } from '@/lib/api/events'
import { useCartDrawer, useCartStore } from '@/stores/cartStore'

/** Page d'un événement : infos pratiques et billetterie (billets incluant éventuellement un article NOT CLASSIC). */
export default function EventPage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const { data: event, isPending, isError, error } = useEvent(slug)
  const lang = i18n.resolvedLanguage ?? 'fr'

  useEffect(() => {
    if (event) document.title = `${event.title} — NOT CLASSIC`
    return () => {
      document.title = 'NOT CLASSIC — Think different. Wear different.'
    }
  }, [event])

  if (isPending) return <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 md:px-10 md:pt-44"><div className="aspect-[16/8] animate-pulse bg-ink-soft" /></div>
  if (isError || !event) {
    const notFound = (error as { response?: { status?: number } } | null)?.response?.status === 404
    return (
      <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 md:px-10 md:pt-44 text-center">
        <p className="text-mute">{notFound ? t('events.notFound') : t('common.error')}</p>
        <Link to="/events" className="btn-outline mt-8 inline-flex">
          OUR EVENTS
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 md:px-10 md:pt-44">
      <Link to="/events" className="label text-mute hover:text-paper">
        ← OUR EVENTS
      </Link>
      <header className="relative -mx-5 mt-6 overflow-hidden md:-mx-10">
        <ParallaxImage
          src={event.coverImageUrl ?? '/brand/hero.webp'}
          wrapperClassName="aspect-[4/5] bg-ink-soft md:aspect-[16/7]"
          className="opacity-60"
          strength={10}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 px-5 pb-8 md:px-10 md:pb-12">
          {event.status === 'CANCELLED' && <p className="label mb-4 text-signal">{t('events.cancelled')}</p>}
          {event.past && event.status !== 'CANCELLED' && <p className="label mb-4 text-mute">{t('events.pastEvent')}</p>}
          <SplitText text={event.title} className="text-6xl leading-[0.9] md:text-9xl" trigger="mount" />
          {event.subtitle && <p className="mt-4 max-w-xl text-lg text-mute">{event.subtitle}</p>}
        </div>
      </header>

      <section className="mt-12 grid gap-16 lg:grid-cols-[1fr_minmax(0,28rem)]">
        <div>
          <dl className="grid gap-6 border-y border-ink-line py-8 sm:grid-cols-2">
            <div>
              <dt className="label text-mute">{t('events.when')}</dt>
              <dd className="mt-2 text-lg first-letter:uppercase">
                <time dateTime={event.startsAt}>{formatEventDate(event.startsAt, lang)}</time>
              </dd>
            </div>
            <div>
              <dt className="label text-mute">{t('events.where')}</dt>
              <dd className="mt-2 text-lg">
                {event.venueName}
                <span className="block text-sm text-mute">
                  {[event.address, event.city].filter(Boolean).join(', ')}
                </span>
              </dd>
            </div>
          </dl>
          {event.description && (
            <Reveal>
              <p className="mt-10 max-w-2xl whitespace-pre-line text-lg leading-relaxed text-mute">{event.description}</p>
            </Reveal>
          )}
        </div>

        <aside aria-labelledby="tickets-title" className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="tickets-title" className="mb-6 font-display text-4xl uppercase">
            {t('events.tickets')}
          </h2>
          {event.tiers.length === 0 ? (
            <p className="text-mute">{t('events.noTickets')}</p>
          ) : (
            <ul className="space-y-4">
              {event.tiers.map((tier) => (
                <li key={tier.id}>
                  <TierCard event={event} tier={tier} />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 text-xs text-mute">{t('events.ticketNote')}</p>
        </aside>
      </section>
    </div>
  )
}

/** Une catégorie de billets : prix, rareté, choix de la taille de l'article inclus, quantité, ajout au panier. */
function TierCard({ event, tier }: { event: EventDetail; tier: TicketTier }) {
  const { t, i18n } = useTranslation()
  const add = useCartStore((s) => s.add)
  const openCart = useCartDrawer((s) => s.openCart)
  const item = tier.includedProduct
  const [variantId, setVariantId] = useState<number | undefined>(() =>
    item && item.options.filter((o) => o.available).length === 1 ? item.options.find((o) => o.available)?.variantId : undefined,
  )
  const [quantity, setQuantity] = useState(1)
  const selected = item?.options.find((o) => o.variantId === variantId)
  const max = Math.min(tier.maxPerOrder, tier.remaining ?? tier.maxPerOrder)
  const canBuy = tier.onSale && (!item || selected?.available)

  const status = event.status === 'CANCELLED'
    ? t('events.cancelled')
    : tier.soldOut
      ? t('events.soldOut')
      : !tier.onSale && tier.salesStart && new Date(tier.salesStart) > new Date()
        ? t('events.salesFrom', { date: formatEventDate(tier.salesStart, i18n.resolvedLanguage ?? 'fr', false) })
        : !tier.onSale
          ? t('events.salesClosed')
          : tier.remaining !== undefined
            ? t('events.remaining', { count: tier.remaining })
            : null

  const buy = () => {
    if (!canBuy) return
    add(
      {
        key: `t:${tier.id}:${variantId ?? 0}`,
        ticketTierId: tier.id,
        variantId: selected?.variantId,
        eventSlug: event.slug,
        name: `${event.title} — ${tier.name}`,
        colorName: formatEventDate(event.startsAt, i18n.resolvedLanguage ?? 'fr', false),
        includedItem: item
          ? `${item.name}${selected && !item.name.toLowerCase().includes(selected.colorName.toLowerCase()) ? ` (${selected.colorName})` : ''}`
          : undefined,
        sizeLabel: selected?.sizeLabel ?? '',
        imageUrl: item?.imageUrl ?? event.coverImageUrl,
        unitPrice: tier.price,
        maxQuantity: max,
      },
      quantity,
    )
    openCart()
  }

  return (
    <div className={`border p-5 transition-colors ${tier.onSale ? 'border-ink-line hover:border-mute' : 'border-ink-line opacity-70'}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold">{tier.name}</p>
          {tier.description && <p className="mt-1 text-sm text-mute">{tier.description}</p>}
        </div>
        <Price money={tier.price} className="shrink-0 font-display text-2xl" />
      </div>

      {item && (
        <div className="mt-5 flex gap-4 border-t border-ink-line pt-5">
          <Link to={`/shop/${item.slug}`} className="h-24 w-20 shrink-0 overflow-hidden bg-ink-soft">
            {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
          </Link>
          <fieldset className="min-w-0 flex-1">
            <legend className="label text-signal">{t('events.included')}</legend>
            <p className="mt-1 truncate text-sm font-semibold">{item.name}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {item.options.map((o) => (
                <button
                  key={o.variantId}
                  type="button"
                  aria-pressed={o.variantId === variantId}
                  disabled={!o.available || !tier.onSale}
                  onClick={() => setVariantId(o.variantId)}
                  title={o.colorName}
                  className={`h-9 min-w-10 border px-2 text-xs transition-colors ${
                    o.variantId === variantId ? 'border-paper bg-paper text-ink' : 'border-ink-line hover:border-mute'
                  } disabled:cursor-not-allowed disabled:text-mute disabled:line-through disabled:decoration-signal`}
                >
                  {o.sizeLabel}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      {status && <p className={`label mt-4 ${tier.onSale ? 'text-signal' : 'text-mute'}`}>{status}</p>}

      {tier.onSale && (
        <div className="mt-5 flex gap-3">
          <div className="flex items-center border border-ink-line" role="group" aria-label={t('cart.quantityOf', { name: tier.name })}>
            <button
              type="button"
              aria-label={t('cart.decrease')}
              disabled={quantity <= 1}
              onClick={() => setQuantity((q) => q - 1)}
              className="h-12 w-10 text-lg hover:bg-ink-soft disabled:opacity-30"
            >
              −
            </button>
            <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">{quantity}</span>
            <button
              type="button"
              aria-label={t('cart.increase')}
              disabled={quantity >= max}
              onClick={() => setQuantity((q) => q + 1)}
              className="h-12 w-10 text-lg hover:bg-ink-soft disabled:opacity-30"
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={buy}
            disabled={!canBuy}
            className="btn-signal flex-1 disabled:cursor-not-allowed disabled:bg-ink-line disabled:text-mute"
          >
            {item && !selected ? t('events.chooseSize') : t('events.addTickets')}
          </button>
        </div>
      )}
    </div>
  )
}
