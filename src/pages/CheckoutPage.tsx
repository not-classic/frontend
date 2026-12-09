import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { SplitText } from '@/components/motion/SplitText'
import { Price } from '@/components/shop/Price'
import { checkoutApi, orderTokens, toLineRequests, type PaymentMethod, type Quote } from '@/lib/api/checkout'
import { toProblem } from '@/lib/api/client'
import type { ProblemDetail } from '@/lib/api/types'
import { useAuthStore } from '@/stores/authStore'
import { lineGroup, useCartStore } from '@/stores/cartStore'

/** Pays proposés : Burkina Faso et UEMOA d'abord (F CFA), puis l'international (euros). */
const COUNTRIES = ['BF', 'CI', 'ML', 'SN', 'NE', 'TG', 'BJ', 'GN', 'GH', 'FR', 'BE', 'CH', 'DE', 'IT', 'ES', 'GB', 'CA', 'US', 'MA']

const STUDIO_BACKDROP = '#d6d5d1'

/** Petite temporisation : la ville saisie ne relance pas un devis à chaque frappe. */
function useDebounced<T>(value: T, delay = 400): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(id)
  }, [value, delay])
  return debounced
}

/**
 * Checkout (EF-30 à EF-33) : coordonnées, adresse, mode de livraison et frais selon la zone, code promo,
 * moyen de paiement selon le pays. Le serveur recalcule tout ; la page ne fait qu'afficher son devis.
 */
export default function CheckoutPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const lang = i18n.resolvedLanguage ?? 'fr'
  const allLines = useCartStore((s) => s.lines)
  const cart = useMemo(() => allLines.filter((l) => lineGroup(l) === 'items'), [allLines])
  const hasTickets = allLines.some((l) => lineGroup(l) === 'tickets')
  const clearCart = useCartStore((s) => s.clearGroup)
  const user = useAuthStore((s) => s.user)

  const [form, setForm] = useState({
    email: user?.email ?? '',
    phone: '',
    fullName: [user?.firstName, user?.lastName].filter(Boolean).join(' '),
    line1: '',
    line2: '',
    city: 'Ouagadougou',
    country: 'BF',
    notes: '',
  })
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }))
  const [shippingMethodId, setShippingMethodId] = useState<number | undefined>()
  const [method, setMethod] = useState<PaymentMethod | undefined>()
  const [promoInput, setPromoInput] = useState('')
  const [promoCode, setPromoCode] = useState<string | undefined>()
  const [error, setError] = useState<ProblemDetail | null>(null)

  useEffect(() => {
    document.title = `${t('checkout.title')} — NOT CLASSIC`
  }, [t])

  const lines = useMemo(() => toLineRequests(cart), [cart])
  const city = useDebounced(form.city.trim())
  const quote = useQuery({
    queryKey: ['checkout', 'quote', lines, form.country, city, shippingMethodId, promoCode, lang],
    queryFn: () => checkoutApi.quote({ lines, country: form.country, city: city || undefined, shippingMethodId, promoCode }),
    enabled: lines.length > 0,
    placeholderData: keepPreviousData,
  })
  const q = quote.data

  // Le moyen choisi doit rester proposé pour l'adresse (ex. paiement à la livraison hors Ouagadougou)
  const selectedMethod = method && q?.paymentMethods.includes(method) ? method : q?.paymentMethods[0]

  const place = useMutation({
    mutationFn: async () => {
      const order = await checkoutApi.createOrder({
        lines,
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: {
          fullName: form.fullName.trim(),
          line1: form.line1.trim(),
          line2: form.line2.trim() || undefined,
          city: form.city.trim(),
          country: form.country,
        },
        shippingMethodId: q!.shippingMethodId!,
        promoCode: q?.promo?.valid ? q.promo.code : undefined,
        locale: lang,
        notes: form.notes.trim() || undefined,
      })
      orderTokens.set(order.number, order.accessToken)
      const payment = await checkoutApi.pay(order.number, selectedMethod!)
      return { order, payment }
    },
    onSuccess: ({ order, payment }) => {
      clearCart('items')
      if (payment.paymentUrl) {
        const url = new URL(payment.paymentUrl, window.location.origin)
        // Prestataire simulé : page du site ; vrai prestataire : page hébergée externe
        if (url.origin === window.location.origin) navigate(url.pathname)
        else window.location.assign(url.toString())
      } else {
        navigate(`/commande/${order.number}`)
      }
    },
    onError: (e) => {
      setError(toProblem(e))
      void quote.refetch()
    },
  })

  if (cart.length === 0 && !place.isSuccess) {
    return (
      <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 text-center md:px-10 md:pt-44">
        <p className="text-mute">{t(hasTickets ? 'checkout.onlyTickets' : 'cart.empty')}</p>
        <Link to={hasTickets ? '/checkout/billets' : '/shop'} className="btn-signal mt-8">
          {t(hasTickets ? 'cart.checkoutTickets' : 'home.explore')}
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
      <SplitText text={t('checkout.title')} className="mt-6 text-6xl md:text-8xl" trigger="mount" />

      <form onSubmit={submit} className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-16 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-20">
        <div className="space-y-14">
          <Step index="01" title={t('checkout.contact')}>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
              <Input label={t('checkout.email')} type="email" autoComplete="email" required value={form.email} onChange={(v) => set('email', v)} />
              <Input label={t('checkout.phone')} type="tel" autoComplete="tel" required placeholder="+226 70 00 00 00" pattern="^\+?[0-9 ]{8,20}$" value={form.phone} onChange={(v) => set('phone', v)} hint={t('checkout.phoneHint')} />
            </div>
          </Step>

          <Step index="02" title={t('checkout.address')}>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
              <Input label={t('checkout.fullName')} autoComplete="name" required value={form.fullName} onChange={(v) => set('fullName', v)} className="md:col-span-2" />
              <label className="flex flex-col gap-2">
                <span className="label text-mute">{t('checkout.country')}</span>
                <select
                  value={form.country}
                  onChange={(e) => set('country', e.target.value)}
                  autoComplete="country"
                  className="h-12 border border-ink-line bg-ink px-4 outline-none focus:border-paper"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {countryName(c)}
                    </option>
                  ))}
                </select>
              </label>
              <Input label={t('checkout.city')} autoComplete="address-level2" required value={form.city} onChange={(v) => set('city', v)} />
              <Input label={t('checkout.line1')} autoComplete="address-line1" required value={form.line1} onChange={(v) => set('line1', v)} hint={t('checkout.line1Hint')} className="md:col-span-2" />
              <Input label={t('checkout.line2')} autoComplete="address-line2" value={form.line2} onChange={(v) => set('line2', v)} className="md:col-span-2" />
            </div>
          </Step>

          <Step index="03" title={t('checkout.delivery')}>
            {q && q.shippingOptions.length === 0 && <p className="text-sm text-signal">{t('checkout.noDelivery')}</p>}
            <div className="space-y-3" role="radiogroup" aria-label={t('checkout.delivery')}>
              {q?.shippingOptions.map((o) => (
                <Choice key={o.id} checked={q.shippingMethodId === o.id} onSelect={() => setShippingMethodId(o.id)} name="shipping">
                  <span className="flex-1">
                    <span className="block font-semibold">{o.name}</span>
                    <span className="block text-xs text-mute">
                      {o.maxDays <= 1 ? t('checkout.sameDay') : o.minDays === 0 ? t('checkout.withinDays', { count: o.maxDays }) : t('checkout.days', { min: o.minDays, max: o.maxDays })}
                      {o.freeAbove && !o.free && ` · ${t('checkout.freeAbove')} `}
                      {o.freeAbove && !o.free && <Price money={o.freeAbove} />}
                    </span>
                  </span>
                  {o.free ? <span className="label text-signal">{t('checkout.free')}</span> : <Price money={o.fee} />}
                </Choice>
              ))}
            </div>
          </Step>

          <Step index="04" title={t('checkout.payment')}>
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
            <label className="mt-6 flex flex-col gap-2">
              <span className="label text-mute">{t('checkout.notes')}</span>
              <textarea
                value={form.notes}
                onChange={(e) => set('notes', e.target.value)}
                maxLength={1000}
                rows={2}
                className="border border-ink-line bg-transparent p-4 outline-none focus:border-paper"
              />
            </label>
          </Step>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <Summary
            quote={q}
            loading={quote.isFetching}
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
          {quote.isError && <p className="mt-4 text-sm text-signal">{toProblem(quote.error).detail ?? t('common.error')}</p>}
          <button
            type="submit"
            disabled={!q?.orderable || !selectedMethod || place.isPending || quote.isFetching}
            className="btn-signal mt-6 w-full disabled:cursor-not-allowed disabled:bg-ink-line disabled:text-mute"
          >
            {place.isPending ? t('checkout.placing') : q ? (
              <>
                {selectedMethod === 'CASH_ON_DELIVERY' ? t('checkout.confirmOrder') : t('checkout.pay')} <Price money={q.total} />
              </>
            ) : (
              t('checkout.pay')
            )}
          </button>
          <p className="mt-4 text-center text-xs text-mute">{t('checkout.reservationNote')}</p>
        </aside>
      </form>
    </div>
  )
}

export function Step({ index, title, children }: { index: string; title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-6 flex items-baseline gap-4 border-b border-ink-line pb-4">
        <span className="label text-signal">{index}</span>
        <span className="font-display text-3xl uppercase">{title}</span>
      </h2>
      {children}
    </section>
  )
}

export function Input({
  label,
  hint,
  onChange,
  className = '',
  ...props
}: { label: string; hint?: string; onChange: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'>) {
  return (
    <label className={`flex flex-col gap-2 ${className}`}>
      <span className="label text-mute">
        {label}
        {props.required && ' *'}
      </span>
      <input {...props} onChange={(e) => onChange(e.target.value)} className="h-12 w-full min-w-0 border border-ink-line bg-transparent px-4 outline-none transition-colors focus:border-paper" />
      {hint && <span className="text-xs text-mute">{hint}</span>}
    </label>
  )
}

/** Choix exclusif accessible (bouton radio natif masqué, carte entière cliquable). */
export function Choice({ checked, onSelect, name, children }: { checked: boolean; onSelect: () => void; name: string; children: ReactNode }) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-4 border p-4 transition-colors ${
        checked ? 'border-paper bg-ink-soft' : 'border-ink-line hover:border-mute'
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      <span aria-hidden className={`h-4 w-4 shrink-0 rounded-full border ${checked ? 'border-[5px] border-signal' : 'border-mute'}`} />
      {children}
    </label>
  )
}

/** Pastilles de marque des moyens de paiement (couleurs des opérateurs, sans reproduire leurs logos). */
export function PaymentLogo({ method }: { method: PaymentMethod }) {
  const styles: Record<PaymentMethod, { bg: string; fg: string; text: string }> = {
    ORANGE_MONEY: { bg: '#ff7900', fg: '#000', text: 'OM' },
    MOOV_MONEY: { bg: '#0067b1', fg: '#fff', text: 'MOOV' },
    WAVE: { bg: '#1dc3f1', fg: '#0b1f3a', text: 'WAVE' },
    CARD: { bg: '#f5f5f2', fg: '#111', text: 'CB' },
    CASH_ON_DELIVERY: { bg: '#2a2a2a', fg: '#f5f5f2', text: 'CFA' },
  }
  const s = styles[method]
  return (
    <span aria-hidden className="flex h-9 w-14 shrink-0 items-center justify-center text-[0.65rem] font-black tracking-wider" style={{ backgroundColor: s.bg, color: s.fg }}>
      {s.text}
    </span>
  )
}

export function Summary({
  quote,
  loading,
  promoInput,
  onPromoInput,
  onApplyPromo,
  onRemovePromo,
  withShipping = true,
}: {
  withShipping?: boolean
  quote?: Quote
  loading: boolean
  promoInput: string
  onPromoInput: (v: string) => void
  onApplyPromo: () => void
  onRemovePromo: () => void
}) {
  const { t } = useTranslation()
  if (!quote) return <div className="h-96 animate-pulse bg-ink-soft" />
  return (
    <div className={`border border-ink-line p-6 transition-opacity ${loading ? 'opacity-70' : ''}`} aria-busy={loading}>
      <h2 className="label mb-4">{t('checkout.summary')}</h2>
      <ul className="divide-y divide-ink-line">
        {quote.lines.map((l) => (
          <li key={l.index} className="flex gap-4 py-4">
            <div className="h-20 w-16 shrink-0 overflow-hidden" style={{ backgroundColor: l.kind === 'CUSTOMIZATION' ? STUDIO_BACKDROP : '#1c1c1c' }}>
              {l.imageUrl && <img src={l.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />}
            </div>
            <div className="min-w-0 flex-1">
              {l.kind === 'TICKET' && <p className="label text-[0.6rem] text-signal">{t('cart.ticket')}</p>}
              <p className="truncate text-sm font-semibold">{l.name}</p>
              {l.detail && <p className="text-xs text-mute">{l.detail}</p>}
              <p className="text-xs text-mute">× {l.quantity}</p>
              {l.issue && <p className="mt-1 text-xs font-semibold text-signal">{t(`checkout.issues.${l.issue}`, { defaultValue: t('checkout.issues.UNAVAILABLE'), count: l.maxQuantity ?? 0 })}</p>}
            </div>
            <Price money={l.total} className="shrink-0 text-sm" />
          </li>
        ))}
      </ul>

      <div className="mt-4 border-t border-ink-line pt-4">
        {quote.promo?.valid ? (
          <div className="flex items-center justify-between text-sm">
            <span>
              {t('checkout.promoApplied')} <strong>{quote.promo.code}</strong>
            </span>
            <button type="button" onClick={onRemovePromo} className="label text-[0.65rem] text-mute hover:text-signal">
              {t('cart.remove')}
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              value={promoInput}
              onChange={(e) => onPromoInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  onApplyPromo()
                }
              }}
              placeholder={t('checkout.promoPlaceholder')}
              aria-label={t('checkout.promoPlaceholder')}
              className="h-11 min-w-0 flex-1 border border-ink-line bg-transparent px-3 text-sm uppercase outline-none focus:border-paper"
            />
            <button type="button" onClick={onApplyPromo} disabled={!promoInput.trim()} className="btn-ghost min-h-11 px-4 disabled:opacity-40">
              {t('checkout.apply')}
            </button>
          </div>
        )}
        {quote.promo && !quote.promo.valid && (
          <p className="mt-2 text-xs text-signal">{t(`checkout.promoRejections.${quote.promo.rejection ?? 'UNKNOWN'}`)}</p>
        )}
      </div>

      <dl className="mt-4 space-y-2 border-t border-ink-line pt-4 text-sm">
        <Row label={t('cart.subtotal')}>
          <Price money={quote.subtotal} />
        </Row>
        {withShipping && (
          <Row label={t('checkout.shipping')}>
            {quote.shippingOptions.length === 0 ? '—' : quote.shippingFee.amount === 0 ? t('checkout.free') : <Price money={quote.shippingFee} />}
          </Row>
        )}
        {quote.discount.amount > 0 && (
          <Row label={t('checkout.discount')}>
            − <Price money={quote.discount} />
          </Row>
        )}
        <div className="flex items-baseline justify-between border-t border-ink-line pt-4">
          <dt className="label">{t('checkout.total')}</dt>
          <dd>
            <Price money={quote.total} className="font-display text-3xl" />
          </dd>
        </div>
      </dl>
      {quote.currency === 'EUR' && <p className="mt-3 text-xs text-mute">{t('checkout.eurNote')}</p>}
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-mute">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}
