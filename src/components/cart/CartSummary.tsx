import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Price } from '@/components/shop/Price'
import { cartSubtotal, lineGroup, useCartDrawer, useCartStore, type CartGroup } from '@/stores/cartStore'
import { CartLines } from './CartLines'

/** Sous-total indicatif d'un parcours et passage à son checkout (le serveur y recalcule tout). */
export function CartSummary({ group = 'items' }: { group?: CartGroup }) {
  const { t } = useTranslation()
  const lines = useCartStore((s) => s.lines).filter((l) => lineGroup(l) === group)
  const closeCart = useCartDrawer((s) => s.closeCart)
  const subtotal = cartSubtotal(lines)
  const count = lines.reduce((n, l) => n + l.quantity, 0)
  if (!subtotal) return null
  const tickets = group === 'tickets'
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <span className="label">{t('cart.subtotal')} <span className="text-mute">({t(tickets ? 'cart.tickets' : 'cart.items', { count })})</span></span>
        <Price money={subtotal} className="text-2xl" />
      </div>
      <p className="text-xs text-mute">{t(tickets ? 'cart.ticketsNote' : 'cart.shippingNote')}</p>
      <Link to={tickets ? '/checkout/billets' : '/checkout'} onClick={closeCart} className="btn-signal w-full">
        {t(tickets ? 'cart.checkoutTickets' : 'cart.checkout')}
      </Link>
      <p className="text-center text-xs text-mute">{t(tickets ? 'cart.ticketsPaymentNote' : 'cart.paymentNote')}</p>
    </div>
  )
}

/** Panier découpé par parcours : articles puis billets, chacun avec son récapitulatif et son bouton. */
export function CartSections({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  const lines = useCartStore((s) => s.lines)
  const groups = (['items', 'tickets'] as const).filter((g) => lines.some((l) => lineGroup(l) === g))
  const titled = groups.length > 1
  return (
    <div className={compact ? 'flex flex-col gap-12' : 'flex flex-col gap-20'}>
      {groups.map((g) => (
        <section key={g} aria-label={t(g === 'tickets' ? 'cart.ticketsTitle' : 'cart.itemsTitle')}>
          {titled && <h2 className="mb-4 font-display text-3xl uppercase">{t(g === 'tickets' ? 'cart.ticketsTitle' : 'cart.itemsTitle')}</h2>}
          {compact ? (
            <div className="flex flex-col gap-6">
              <CartLines compact group={g} />
              <CartSummary group={g} />
            </div>
          ) : (
            <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr] lg:gap-20">
              <CartLines group={g} />
              <aside className="lg:sticky lg:top-28 lg:self-start">
                <CartSummary group={g} />
              </aside>
            </div>
          )}
        </section>
      ))}
      {titled && <p className="text-xs text-mute">{t('cart.separateNote')}</p>}
    </div>
  )
}
