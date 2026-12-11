import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { SocialButtons } from '@/components/auth/SocialButtons'
import { SplitText } from '@/components/motion/SplitText'
import { Price } from '@/components/shop/Price'
import { accountApi } from '@/lib/api/account'
import { TicketCard } from '@/components/events/TicketCard'
import { useMyOrders, useMyTickets } from '@/lib/api/checkout'
import { restoreSession, toProblem } from '@/lib/api/client'
import { keepAcrossLanguages, useLang, usePageTitle } from '@/i18n/live'
import type { Customization } from '@/lib/api/studio'
import type { AuthResponse } from '@/lib/api/types'
import { useAuthStore } from '@/stores/authStore'

/** Espace client (compte optionnel) : connexion rapide Google / Apple ou e-mail, et créations sauvegardées. */
export default function AccountPage() {
  const { t } = useTranslation()
  usePageTitle(t('account.title'))
  const accessToken = useAuthStore((s) => s.accessToken)
  const refreshToken = useAuthStore((s) => s.refreshToken)
  const [restoring, setRestoring] = useState(!accessToken && Boolean(refreshToken))

  useEffect(() => {
    if (accessToken || !refreshToken) return
    void restoreSession().finally(() => setRestoring(false))
  }, [accessToken, refreshToken])

  return (
    <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 md:px-10 md:pt-44">
      {restoring && !accessToken ? <div className="h-64 animate-pulse bg-ink-soft" /> : accessToken ? <Profile /> : <SignIn />}
    </div>
  )
}

function SignIn() {
  const { t } = useTranslation()
  const setSession = useAuthStore((s) => s.setSession)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [form, setForm] = useState({ email: '', password: '', firstName: '' })
  const [error, setError] = useState<string | null>(null)

  const onSuccess = useCallback((auth: AuthResponse) => setSession(auth), [setSession])
  const onError = useCallback((message: string) => setError(message), [])

  const submit = useMutation({
    mutationFn: () =>
      mode === 'login'
        ? accountApi.login(form.email, form.password)
        : accountApi.register({ email: form.email, password: form.password, firstName: form.firstName || undefined }),
    onSuccess,
    onError: (e) => setError(toProblem(e).detail ?? t('common.error')),
  })
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    submit.mutate()
  }

  return (
    <div className="grid gap-16 md:grid-cols-2">
      <div>
        <p className="label mb-6 text-signal">{t('account.eyebrow')}</p>
        <SplitText text={t('account.title')} className="text-6xl md:text-8xl" trigger="mount" />
        <p className="mt-8 max-w-md text-lg text-mute">{t('account.intro')}</p>
      </div>
      <div className="w-full max-w-md md:justify-self-end">
        <SocialButtons onSuccess={onSuccess} onError={onError} />
        <div className="my-8 flex items-center gap-4 text-xs uppercase tracking-[0.2em] text-mute">
          <span className="h-px flex-1 bg-ink-line" />
          {t('account.or')}
          <span className="h-px flex-1 bg-ink-line" />
        </div>
        <div role="tablist" className="mb-6 flex border-b border-ink-line">
          {(['login', 'register'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`label -mb-px border-b-2 px-1 pb-3 mr-6 ${mode === m ? 'border-signal text-paper' : 'border-transparent text-mute hover:text-paper'}`}
            >
              {t(m === 'login' ? 'account.signIn' : 'account.register')}
            </button>
          ))}
        </div>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {mode === 'register' && (
            <Input label={t('account.firstName')} value={form.firstName} onChange={(v) => setForm({ ...form, firstName: v })} autoComplete="given-name" />
          )}
          <Input label={t('account.email')} type="email" required value={form.email} onChange={(v) => setForm({ ...form, email: v })} autoComplete="email" />
          <Input
            label={t('account.password')}
            type="password"
            required
            minLength={mode === 'register' ? 10 : undefined}
            value={form.password}
            onChange={(v) => setForm({ ...form, password: v })}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            hint={mode === 'register' ? t('account.passwordHint') : undefined}
          />
          {error && <p role="alert" className="text-sm text-signal">{error}</p>}
          <button type="submit" className="btn-signal mt-2" disabled={submit.isPending}>
            {submit.isPending ? t('common.loading') : t(mode === 'login' ? 'account.signIn' : 'account.createAccount')}
          </button>
        </form>
      </div>
    </div>
  )
}

function Input({ label, hint, onChange, ...props }: { label: string; hint?: string; onChange: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'>) {
  return (
    <label className="flex flex-col gap-2">
      <span className="label text-mute">{label}</span>
      <input {...props} onChange={(e) => onChange(e.target.value)} className="h-12 border border-ink-line bg-transparent px-4 outline-none transition-colors focus:border-paper" />
      {hint && <span className="text-xs text-mute">{hint}</span>}
    </label>
  )
}

function Profile() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const lang = useLang()
  const creations = useQuery({
    queryKey: ['me', 'customizations', lang],
    queryFn: accountApi.customizations,
    placeholderData: keepAcrossLanguages<Customization[]>(['me', 'customizations', lang]),
  })

  const logout = async () => {
    const { refreshToken, clear } = useAuthStore.getState()
    if (refreshToken) await accountApi.logout(refreshToken).catch(() => undefined)
    clear()
    qc.removeQueries({ queryKey: ['me'] })
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="label mb-6 text-signal">{t('account.welcomeBack')}</p>
          <SplitText text={user?.firstName ? user.firstName : t('account.title')} className="text-6xl md:text-8xl" trigger="mount" />
          <p className="mt-4 text-mute">{user?.email}</p>
        </div>
        <button type="button" onClick={() => void logout()} className="btn-ghost">
          {t('account.logout')}
        </button>
      </div>

      <MyTickets />

      <MyOrders />

      <section className="mt-24" aria-labelledby="my-creations">
        <h2 id="my-creations" className="text-4xl md:text-6xl">{t('account.myCreations')}</h2>
        {creations.data && creations.data.length === 0 && (
          <p className="mt-6 text-mute">
            {t('account.noCreations')}{' '}
            <Link to="/studio" className="border-b border-signal text-paper">{t('nav.studio')}</Link>
          </p>
        )}
        <ul className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
          {creations.data?.map((c) => (
            <li key={c.id}>
              <Link to={c.shareToken ? `/studio?c=${c.shareToken}` : '/studio'} className="group block" data-cursor={t('account.open')}>
                <div className="aspect-[5/6] overflow-hidden bg-[#d6d5d1]">
                  {c.previewFrontUrl && (
                    <img src={c.previewFrontUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  )}
                </div>
                <p className="mt-3 text-sm font-semibold">{c.garmentTypeName}</p>
                <p className="text-xs text-mute">{c.colorName} · <Price money={c.price} /></p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function MyOrders() {
  const { t, i18n } = useTranslation()
  const orders = useMyOrders(true)
  return (
    <section className="mt-24" aria-labelledby="my-orders">
      <h2 id="my-orders" className="text-4xl md:text-6xl">{t('order.mine')}</h2>
      {orders.data && orders.data.length === 0 && <p className="mt-6 text-mute">{t('order.none')}</p>}
      <ul className="mt-8 divide-y divide-ink-line border-y border-ink-line">
        {orders.data?.map((o) => (
          <li key={o.number}>
            <Link to={`/commande/${o.number}`} className="group flex items-center gap-5 py-5">
              <div className="h-16 w-14 shrink-0 overflow-hidden bg-ink-soft">
                {o.firstItemImageUrl && <img src={o.firstItemImageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold group-hover:text-signal">{o.number}</p>
                <p className="text-xs text-mute">
                  {new Date(o.createdAt).toLocaleDateString(i18n.resolvedLanguage === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'long' })} ·{' '}
                  {t('cart.items', { count: o.itemCount })}
                </p>
              </div>
              <span className={`label text-[0.65rem] ${o.status === 'ANNULEE' ? 'text-mute' : o.status === 'EN_ATTENTE_PAIEMENT' ? 'text-signal' : 'text-paper'}`}>
                {t(`order.status.${o.status}`)}
              </span>
              <Price money={o.total} className="w-28 text-right text-sm" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function MyTickets() {
  const { t } = useTranslation()
  const tickets = useMyTickets(true)
  if (!tickets.data || tickets.data.length === 0) return null
  const upcoming = tickets.data.filter((ticket) => new Date(ticket.endsAt ?? ticket.startsAt) > new Date())
  const shown = upcoming.length > 0 ? upcoming : tickets.data.slice(0, 2)
  return (
    <section className="mt-24" aria-labelledby="my-tickets">
      <h2 id="my-tickets" className="text-4xl md:text-6xl">{t('tickets.mine')}</h2>
      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        {shown.map((ticket) => (
          <TicketCard key={ticket.code} ticket={ticket} />
        ))}
      </div>
    </section>
  )
}
