import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { SplitText } from '@/components/motion/SplitText'
import { keepAcrossLanguages, useLang, usePageTitle } from '@/i18n/live'
import { Price } from '@/components/shop/Price'
import { TicketCard } from '@/components/events/TicketCard'
import { checkoutApi, PLACED, type OrderDetail, type Ticket } from '@/lib/api/checkout'
import { toProblem } from '@/lib/api/client'
import { sizeName } from '@/lib/format/size'

const STUDIO_BACKDROP = '#d6d5d1'

/**
 * Suivi de commande. Paiements validés à la main : articles payés à la livraison (commande confirmée), billets
 * réservés jusqu'à réception du transfert Mobile Money (la page se met à jour quand l'admin valide le paiement).
 */
export default function OrderPage() {
  const { number = '' } = useParams()
  const { t } = useTranslation()
  const lang = useLang()
  usePageTitle(number)

  const status = useQuery({
    queryKey: ['order', number, 'status'],
    queryFn: () => checkoutApi.status(number),
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
  })
  const placed = status.data ? PLACED.includes(status.data.orderStatus) : false
  const detail = useQuery({
    queryKey: ['order', number, 'detail', status.data?.orderStatus, lang],
    queryFn: () => checkoutApi.confirmation(number),
    placeholderData: keepAcrossLanguages<OrderDetail>(['order', number, 'detail', status.data?.orderStatus, lang]),
    enabled: status.isSuccess,
    // Réservation de billets : on guette la validation du paiement par l'équipe
    refetchInterval: (query) => (query.state.data?.transfer ? 20_000 : false),
  })
  const order = detail.data
  const ticketOrder = order?.kind === 'TICKETS'
  const reserved = Boolean(order?.transfer)
  const tickets = useQuery({
    queryKey: ['order', number, 'tickets', order?.status, reserved, lang],
    queryFn: () => checkoutApi.tickets(number),
    placeholderData: keepAcrossLanguages<Ticket[]>(['order', number, 'tickets', order?.status, reserved, lang]),
    enabled: placed && ticketOrder,
  })

  if (status.isPending) {
    return (
      <Shell>
        <div className="h-64 animate-pulse bg-ink-soft" />
      </Shell>
    )
  }
  if (status.isError) {
    return (
      <Shell>
        <p className="text-mute">{toProblem(status.error).status === 404 ? t('order.notFound') : t('common.error')}</p>
        <Link to="/compte" className="btn-ghost mt-8">
          {t('nav.myAccount')}
        </Link>
      </Shell>
    )
  }

  const s = status.data
  return (
    <Shell>
      <p className="label text-mute">{t('order.number', { number })}</p>
      {placed && ticketOrder && reserved && order ? (
        <TicketsReserved order={order} tickets={tickets.data} loading={tickets.isPending} />
      ) : placed && ticketOrder ? (
        <TicketsReady email={order?.email} tickets={tickets.data} loading={tickets.isPending} />
      ) : placed ? (
        <Welcome order={order} cashOnDelivery={s.paymentStatus !== 'CONFIRME'} />
      ) : s.orderStatus === 'ANNULEE' ? (
        <div className="mt-6">
          <SplitText text={t('order.cancelledTitle')} className="text-6xl md:text-8xl" trigger="mount" />
          <p className="mt-6 max-w-xl text-lg text-mute">{t(ticketOrder ? 'order.cancelledTicketsBody' : 'order.cancelledBody')}</p>
          <Link to={ticketOrder ? '/events' : '/shop'} className="btn-signal mt-10">
            {t(ticketOrder ? 'nav.events' : 'home.explore')}
          </Link>
        </div>
      ) : order ? (
        <Finalize order={order} />
      ) : null}

      {order && <Recap order={order} />}
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-screen-xl px-5 pb-32 pt-32 md:px-10 md:pt-44">{children}</div>
}

/** Commande créée mais paiement pas encore choisi (page fermée trop tôt) : on la finalise ici. */
function Finalize({ order }: { order: OrderDetail }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const method = order.paymentMethods[0]
  const finalize = useMutation({
    mutationFn: () => checkoutApi.pay(order.number, method!),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['order', order.number] }),
  })
  return (
    <div className="mt-6">
      <SplitText text={t('order.finalizeTitle')} className="text-6xl md:text-8xl" trigger="mount" />
      <p className="mt-6 max-w-xl text-lg text-mute">{t(order.kind === 'TICKETS' ? 'order.finalizeTicketsBody' : 'order.finalizeBody')}</p>
      <button type="button" disabled={!method || finalize.isPending} onClick={() => finalize.mutate()} className="btn-signal mt-8 disabled:opacity-50">
        {t(order.kind === 'TICKETS' ? 'ticketCheckout.reserve' : 'checkout.confirmOrder')}
      </button>
      {finalize.isError && <p className="mt-4 text-sm text-signal">{toProblem(finalize.error).detail}</p>}
    </div>
  )
}

/** EF-34 : texte du client, en anglais d'origine ; traduit en français depuis sa demande du 11 décembre 2026. */
function Welcome({ order, cashOnDelivery }: { order?: OrderDetail; cashOnDelivery: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="mt-6" aria-live="polite">
      <SplitText text={t('order.welcomeLine1')} className="text-5xl leading-[0.9] md:text-8xl" trigger="mount" />
      <SplitText text={t('order.welcomeLine2')} className="text-5xl leading-[0.9] text-signal md:text-8xl" trigger="mount" delay={0.5} />
      <p className="mt-8 max-w-xl text-lg">{t('order.welcomeBody')}</p>
      <p className="mt-4 max-w-xl text-sm text-mute">{cashOnDelivery ? t('order.codConfirmed') : t('order.paidConfirmed', { email: order?.email ?? '' })}</p>
      {order?.whatsappUrl && (
        <a href={order.whatsappUrl} target="_blank" rel="noreferrer" className="btn-signal mt-10">
          {t('order.joinMindset')}
        </a>
      )}
    </div>
  )
}

/** Réservation : instructions de paiement par transfert Mobile Money + preuve WhatsApp, QR de réservation. */
function TicketsReserved({ order, tickets, loading }: { order: OrderDetail; tickets?: Ticket[]; loading: boolean }) {
  const { t, i18n } = useTranslation()
  const transfer = order.transfer!
  const deadline = transfer.deadline
    ? new Date(transfer.deadline).toLocaleString(i18n.resolvedLanguage === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'full', timeStyle: 'short' })
    : null
  return (
    <div className="mt-6" aria-live="polite">
      <SplitText text={t('tickets.reservedTitle')} className="text-6xl leading-[0.9] md:text-8xl" trigger="mount" />
      <p className="mt-6 max-w-2xl text-lg text-mute">{t('tickets.reservedBody')}</p>

      <ol className="mt-10 max-w-2xl space-y-6 border-2 border-signal p-6 md:p-8">
        <li>
          <p className="label text-signal">{t('tickets.step1')}</p>
          <p className="mt-2 text-lg">
            {t('tickets.send')} <Price money={order.total} className="font-display text-2xl" /> {t('tickets.byMobileMoney')}
          </p>
          <p className="mt-2 font-display text-4xl tracking-wide md:text-5xl">
            <a href={`tel:${transfer.number.replace(/\s/g, '')}`} className="hover:text-signal">
              {transfer.number}
            </a>
          </p>
        </li>
        <li>
          <p className="label text-signal">{t('tickets.step2')}</p>
          <p className="mt-2">{t('tickets.sendProof', { number: order.number })}</p>
          <a href={transfer.whatsappUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-12 items-center gap-3 bg-[#25D366] px-6 text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
              <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3Z" />
            </svg>
            {t('tickets.whatsappProof')}
          </a>
        </li>
        <li>
          <p className="label text-signal">{t('tickets.step3')}</p>
          <p className="mt-2 text-mute">{t('tickets.afterValidation')}</p>
          {deadline && <p className="mt-2 text-xs text-mute">{t('tickets.deadline', { date: deadline })}</p>}
        </li>
      </ol>

      <div className="mt-12 grid gap-6 xl:grid-cols-2">
        {loading && <div className="h-64 animate-pulse bg-ink-soft" />}
        {tickets?.map((ticket) => <TicketCard key={ticket.code} ticket={ticket} />)}
      </div>
    </div>
  )
}

function TicketsReady({ email, tickets, loading }: { email?: string; tickets?: Ticket[]; loading: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="mt-6" aria-live="polite">
      <SplitText text={t('tickets.readyTitle')} className="text-6xl leading-[0.9] md:text-8xl" trigger="mount" />
      <p className="mt-6 max-w-xl text-lg text-mute">{t('tickets.readyBody', { email: email ?? '' })}</p>
      <div className="mt-12 grid gap-6 xl:grid-cols-2">
        {loading && <div className="h-64 animate-pulse bg-ink-soft" />}
        {tickets?.map((ticket) => <TicketCard key={ticket.code} ticket={ticket} />)}
      </div>
    </div>
  )
}

function Recap({ order }: { order: OrderDetail }) {
  const { t } = useTranslation()
  const a = order.shippingAddress
  return (
    <section className="mt-20 grid gap-12 border-t border-ink-line pt-12 lg:grid-cols-[1.5fr_1fr]">
      <ul className="divide-y divide-ink-line">
        {order.items.map((i, idx) => (
          <li key={idx} className="flex gap-4 py-4">
            <div className="h-24 w-20 shrink-0 overflow-hidden" style={{ backgroundColor: i.kind === 'CUSTOMIZATION' ? STUDIO_BACKDROP : '#1c1c1c' }}>
              {i.imageUrl && <img src={i.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />}
            </div>
            <div className="min-w-0 flex-1">
              {i.kind === 'TICKET' && <p className="label text-[0.6rem] text-signal">{t('cart.ticket')}</p>}
              {i.kind === 'CUSTOMIZATION' && <p className="label text-[0.6rem] text-signal">{t('cart.creation')}</p>}
              <p className="text-sm font-semibold">{i.name}</p>
              <p className="text-xs text-mute">{[i.colorName, i.sizeLabel && `${t('cart.size')} ${sizeName(i.sizeLabel, t)}`, `× ${i.quantity}`].filter(Boolean).join(' · ')}</p>
            </div>
            <Price money={i.total} className="text-sm" />
          </li>
        ))}
      </ul>
      <div className="space-y-6 text-sm">
        <dl className="space-y-2">
          <div className="flex justify-between"><dt className="text-mute">{t('cart.subtotal')}</dt><dd><Price money={order.subtotal} /></dd></div>
          {order.kind === 'MERCHANDISE' && <div className="flex justify-between"><dt className="text-mute">{t('checkout.shipping')}</dt><dd>{order.shippingFee.amount === 0 ? t('checkout.free') : <Price money={order.shippingFee} />}</dd></div>}
          {order.discount.amount > 0 && <div className="flex justify-between"><dt className="text-mute">{t('checkout.discount')}</dt><dd>− <Price money={order.discount} /></dd></div>}
          <div className="flex items-baseline justify-between border-t border-ink-line pt-3"><dt className="label">{t('checkout.total')}</dt><dd><Price money={order.total} className="font-display text-3xl" /></dd></div>
        </dl>
        {order.kind === 'MERCHANDISE' && (
          <div>
            <p className="label mb-2 text-mute">{t('checkout.delivery')}</p>
            <p>{a.fullName}</p>
            <p className="text-mute">{[a.line1, a.line2, a.city].filter(Boolean).join(', ')}</p>
            {order.shippingMethod && <p className="mt-2 text-mute">{order.shippingMethod}</p>}
          </div>
        )}
      </div>
    </section>
  )
}
