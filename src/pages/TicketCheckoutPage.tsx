import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { SplitText } from '@/components/motion/SplitText'
import { Price } from '@/components/shop/Price'
import { checkoutApi, orderTokens, toLineRequests, type PaymentMethod } from '@/lib/api/checkout'
import { toProblem } from '@/lib/api/client'
import type { ProblemDetail } from '@/lib/api/types'
import { useAuthStore } from '@/stores/authStore'
import { lineGroup, useCartStore } from '@/stores/cartStore'
import { ComingSoonPayments } from '@/components/checkout/PaymentBadge'
import { Choice, Input, PaymentLogo, Step, Summary } from './CheckoutPage'

const COUNTRIES = ['BF', 'CI', 'ML', 'SN', 'NE', 'TG', 'BJ', 'GN', 'GH', 'FR', 'BE', 'CH', 'DE', 'IT', 'ES', 'GB', 'CA', 'US', 'MA']

/**
 * Billetterie OUR EVENTS : parcours distinct des articles. Pas d'adresse ni de livraison (billets envoyés par
 * e-mail, article inclus remis sur place), pas de paiement à la livraison. Le billet est au nom de l'acheteur.
 */
export default function TicketCheckoutPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const lang = i18n.resolvedLanguage ?? 'fr'
  const allLines = useCartStore((s) => s.lines)
  const cart = useMemo(() => allLines.filter((l) => lineGroup(l) === 'tickets'), [allLines])
  const clearGroup = useCartStore((s) => s.clearGroup)
  const user = useAuthStore((s) => s.user)

  const [form, setForm] = useState({
    fullName: [user?.firstName, user?.lastName].filter(Boolean).join(' '),
    email: user?.email ?? '',
    phone: '',
    country: 'BF',
  })
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }))
  const [method, setMethod] = useState<PaymentMethod | undefined>()
  const [promoInput, setPromoInput] = useState('')
  const [promoCode, setPromoCode] = useState<string | undefined>()
  const [error, setError] = useState<ProblemDetail | null>(null)

  useEffect(() => {
    document.title = `${t('ticketCheckout.title')} — NOT CLASSIC`
  }, [t])

  const lines = useMemo(() => toLineRequests(cart), [cart])
  const quote = useQuery({
    queryKey: ['checkout', 'tickets-quote', lines, form.country, promoCode, lang],
    queryFn: () => checkoutApi.quoteTickets({ lines, country: form.country, promoCode }),
    enabled: lines.length > 0,
    placeholderData: keepPreviousData,
  })
  const q = quote.data
  const selectedMethod = method && q?.paymentMethods.includes(method) ? method : q?.paymentMethods[0]

  const place = useMutation({
    mutationFn: async () => {
      const order = await checkoutApi.createTicketOrder({
        lines,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        country: form.country,
        promoCode: q?.promo?.valid ? q.promo.code : undefined,
        locale: lang,
      })
      orderTokens.set(order.number, order.accessToken)
      const payment = await checkoutApi.pay(order.number, selectedMethod!)
      return { order, payment }
    },
    onSuccess: ({ order, payment }) => {
      clearGroup('tickets')
      void payment
      navigate(`/commande/${order.number}`)
    },
    onError: (e) => {
      setError(toProblem(e))
      void quote.refetch()
    },
  })

  if (cart.length === 0 && !place.isSuccess) {
    return (
      <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 text-center md:px-10 md:pt-44">
        <p className="text-mute">{t('ticketCheckout.empty')}</p>
        <Link to="/events" className="btn-signal mt-8">
          OUR EVENTS
        </Link>
      </div>
    )
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!q?.orderable || !selectedMethod) return
    place.mutate()
  }
  const countryName = (code: string) => new Intl.DisplayNames([lang], { type: 'region' }).of(code) ?? code

  return (
    <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 md:px-10 md:pt-44">
      <Link to="/panier" className="label text-mute hover:text-paper">
        ← {t('cart.title')}
      </Link>
      <p className="label mt-6 text-signal">{t('nav.events')}</p>
      <SplitText text={t('ticketCheckout.title')} className="mt-2 text-6xl md:text-8xl" trigger="mount" />

      <form onSubmit={submit} className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-16 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-20">
        <div className="space-y-14">
          <Step index="01" title={t('ticketCheckout.holder')}>
            <p className="mb-6 text-sm text-mute">{t('ticketCheckout.holderHint')}</p>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
              <Input label={t('checkout.fullName')} autoComplete="name" required value={form.fullName} onChange={(v) => set('fullName', v)} className="md:col-span-2" />
              <Input label={t('checkout.email')} type="email" autoComplete="email" required value={form.email} onChange={(v) => set('email', v)} hint={t('ticketCheckout.emailHint')} />
              <Input label={t('checkout.phone')} type="tel" autoComplete="tel" required placeholder="+226 70 00 00 00" pattern="^\+?[0-9 ]{8,20}$" value={form.phone} onChange={(v) => set('phone', v)} />
              <label className="flex flex-col gap-2">
                <span className="label text-mute">{t('checkout.country')}</span>
                <select value={form.country} onChange={(e) => set('country', e.target.value)} className="h-12 w-full border border-ink-line bg-ink px-4 outline-none focus:border-paper">
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {countryName(c)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </Step>

          <Step index="02" title={t('checkout.payment')}>
            <div className="space-y-3" role="radiogroup" aria-label={t('checkout.payment')}>
              {q?.paymentMethods.map((m) => (
                <Choice key={m} checked={selectedMethod === m} onSelect={() => setMethod(m)} name="payment">
                  <PaymentLogo method={m} />
                  <span className="flex-1">
                    <span className="block font-semibold">{t(`checkout.methods.${m}`)}</span>
                    <span className="block text-xs text-mute">{t(`checkout.methodHints.${m}`)}</span>
                  </span>
                </Choice>
              ))}
            </div>
            <div className="mt-6 border border-ink-line p-5 text-sm leading-relaxed">
              <p className="font-semibold">{t('ticketCheckout.howTitle')}</p>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-mute">
                <li>{t('ticketCheckout.how1')}</li>
                <li>{t('ticketCheckout.how2')}</li>
                <li>{t('ticketCheckout.how3')}</li>
              </ol>
            </div>
            <ComingSoonPayments />
          </Step>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <Summary
            quote={q}
            loading={quote.isFetching}
            withShipping={false}
            promoInput={promoInput}
            onPromoInput={setPromoInput}
            onApplyPromo={() => setPromoCode(promoInput.trim() || undefined)}
            onRemovePromo={() => {
              setPromoCode(undefined)
              setPromoInput('')
            }}
          />
          {error && (
            <p role="alert" className="mt-4 border border-signal/60 bg-signal/10 p-4 text-sm">
              {error.detail ?? t('common.error')}
            </p>
          )}
          <button
            type="submit"
            disabled={!q?.orderable || !selectedMethod || place.isPending || quote.isFetching}
            className="btn-signal mt-6 w-full disabled:cursor-not-allowed disabled:bg-ink-line disabled:text-mute"
          >
            {place.isPending ? t('checkout.placing') : q ? (
              <>
                {t('ticketCheckout.reserve')} — <Price money={q.total} />
              </>
            ) : (
              t('ticketCheckout.reserve')
            )}
          </button>
          <p className="mt-4 text-center text-xs text-mute">{t('ticketCheckout.note')}</p>
        </aside>
      </form>
    </div>
  )
}
