import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { SplitText } from '@/components/motion/SplitText'
import { Price } from '@/components/shop/Price'
import { TicketCard } from '@/components/events/TicketCard'
import { checkoutApi, PLACED, type OrderDetail, type PaymentMethod, type Ticket } from '@/lib/api/checkout'
import { toProblem } from '@/lib/api/client'

const STUDIO_BACKDROP = '#d6d5d1'

/**
 * Suivi et confirmation de commande (UC10 étape 7) : le statut est interrogé toutes les 3 s tant que le paiement
 * n'est pas tranché. Commande ferme → message NOT CLASSIC MINDSET (EF-34) ; échec → nouvelle tentative.
 */
export default function OrderPage() {
  const { number = '' } = useParams()
  const { t } = useTranslation()
  const qc = useQueryClient()

  const status = useQuery({
    queryKey: ['order', number, 'status'],
    queryFn: () => checkoutApi.status(number),
    retry: false,
    // Retour du prestataire : toujours relire l'état réel, jamais celui d'une visite précédente
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval: (query) => {
      const s = query.state.data
      if (!s || s.orderStatus !== 'EN_ATTENTE_PAIEMENT') return false
      return s.paymentStatus === 'ECHOUE' || s.paymentStatus === 'ANNULE' || s.paymentStatus === 'EXPIRE' ? false : 3000
    },
  })
  const placed = status.data ? PLACED.includes(status.data.orderStatus) : false
  const detail = useQuery({
    queryKey: ['order', number, 'detail', placed],
    queryFn: () => checkoutApi.confirmation(number),
    enabled: status.isSuccess,
  })
  const ticketOrder = detail.data?.kind === 'TICKETS'
  const tickets = useQuery({
    queryKey: ['order', number, 'tickets'],
    queryFn: () => checkoutApi.tickets(number),
    enabled: placed && ticketOrder,
  })

  useEffect(() => {
    document.title = `${number} — NOT CLASSIC`
  }, [number])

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
  const awaiting = s.orderStatus === 'EN_ATTENTE_PAIEMENT'
  const failed = awaiting && (s.paymentStatus === 'ECHOUE' || s.paymentStatus === 'ANNULE' || s.paymentStatus === 'EXPIRE')

  return (
    <Shell>
      <p className="label text-mute">{t('order.number', { number })}</p>
      {placed && ticketOrder ? (
        <TicketsReady email={detail.data?.email} tickets={tickets.data} loading={tickets.isPending} />
      ) : placed ? (
        <Welcome order={detail.data} cashOnDelivery={s.orderStatus === 'CONFIRMEE'} />
      ) : s.orderStatus === 'ANNULEE' ? (
        <div className="mt-6">
          <SplitText text={t('order.cancelledTitle')} className="text-6xl md:text-8xl" trigger="mount" />
          <p className="mt-6 max-w-xl text-lg text-mute">{t('order.cancelledBody')}</p>
          <Link to="/shop" className="btn-signal mt-10">
            {t('home.explore')}
          </Link>
        </div>
      ) : failed ? (
        <Retry number={number} methods={detail.data?.paymentMethods ?? []} onRetried={() => void qc.invalidateQueries({ queryKey: ['order', number] })} />
      ) : (
        <Waiting />
      )}

      {detail.data && <Recap order={detail.data} />}
      {awaiting && !failed && s.reservationExpiresAt && (
        <p className="mt-8 text-xs text-mute">{t('order.reservedUntil', { time: new Date(s.reservationExpiresAt).toLocaleTimeString() })}</p>
      )}
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-screen-xl px-5 pb-32 pt-32 md:px-10 md:pt-44">{children}</div>
}

function Waiting() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  return (
    <div className="mt-6" aria-live="polite">
      <SplitText text={t('order.waitingTitle')} className="text-6xl md:text-8xl" trigger="mount" />
      <div className="mt-8 flex items-center gap-4 text-mute">
        <motion.span
          aria-hidden
          className="block h-3 w-3 rounded-full bg-signal"
          animate={reduce ? undefined : { opacity: [1, 0.2, 1] }}
          transition={{ duration: 1.6, repeat: Infinity }}
        />
        {t('order.waitingBody')}
      </div>
    </div>
  )
}

/** EF-34 : texte imposé par le client, tel quel (en anglais, signature de la marque). */
function Welcome({ order, cashOnDelivery }: { order?: OrderDetail; cashOnDelivery: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="mt-6" aria-live="polite">
      <SplitText text="You didn't just buy a shirt." className="text-5xl leading-[0.9] md:text-8xl" trigger="mount" />
      <SplitText text="You joined a mindset." className="text-5xl leading-[0.9] text-signal md:text-8xl" trigger="mount" delay={0.5} />
      <p className="mt-8 max-w-xl text-lg">Welcome to NOT CLASSIC MINDSET. Think different. Wear different.</p>
      <p className="mt-4 max-w-xl text-sm text-mute">{cashOnDelivery ? t('order.codConfirmed') : t('order.paidConfirmed', { email: order?.email ?? '' })}</p>
      {order?.whatsappUrl && (
        <a href={order.whatsappUrl} target="_blank" rel="noreferrer" className="btn-signal mt-10">
          JOIN NOT CLASSIC MINDSET
        </a>
      )}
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

function Retry({ number, methods, onRetried }: { number: string; methods: PaymentMethod[]; onRetried: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [method, setMethod] = useState<PaymentMethod | undefined>()
  const chosen = method ?? methods[0]
  const retry = useMutation({
    mutationFn: () => checkoutApi.pay(number, chosen!),
    onSuccess: (p) => {
      onRetried()
      if (p.paymentUrl) {
        const url = new URL(p.paymentUrl, window.location.origin)
        if (url.origin === window.location.origin) navigate(url.pathname)
        else window.location.assign(url.toString())
      }
    },
  })
  return (
    <div className="mt-6">
      <SplitText text={t('order.failedTitle')} className="text-6xl md:text-8xl" trigger="mount" />
      <p className="mt-6 max-w-xl text-lg text-mute">{t('order.failedBody')}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        {methods.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={chosen === m}
            onClick={() => setMethod(m)}
            className={`h-11 border px-4 text-xs font-semibold uppercase tracking-wider ${chosen === m ? 'border-paper bg-paper text-ink' : 'border-ink-line hover:border-mute'}`}
          >
            {t(`checkout.methods.${m}`)}
          </button>
        ))}
      </div>
      <button type="button" disabled={!chosen || retry.isPending} onClick={() => retry.mutate()} className="btn-signal mt-6 disabled:opacity-50">
        {t('order.retry')}
      </button>
      {retry.isError && <p className="mt-4 text-sm text-signal">{toProblem(retry.error).detail}</p>}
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
              <p className="text-xs text-mute">{[i.colorName, i.sizeLabel && `${t('cart.size')} ${i.sizeLabel}`, `× ${i.quantity}`].filter(Boolean).join(' · ')}</p>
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
