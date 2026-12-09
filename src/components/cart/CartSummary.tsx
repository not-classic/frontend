import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Price } from '@/components/shop/Price'
import { cartSubtotal, useCartDrawer, useCartStore } from '@/stores/cartStore'

/** Sous-total indicatif et passage au checkout (le serveur y recalcule prix, livraison et remises). */
export function CartSummary() {
  const { t } = useTranslation()
  const lines = useCartStore((s) => s.lines)
  const closeCart = useCartDrawer((s) => s.closeCart)
  const subtotal = cartSubtotal(lines)
  const count = lines.reduce((n, l) => n + l.quantity, 0)
  if (!subtotal) return null
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <span className="label">{t('cart.subtotal')} <span className="text-mute">({t('cart.items', { count })})</span></span>
        <Price money={subtotal} className="text-2xl" />
      </div>
      <p className="text-xs text-mute">{t('cart.shippingNote')}</p>
      <Link to="/checkout" onClick={closeCart} className="btn-signal w-full">
        {t('cart.checkout')}
      </Link>
      <p className="text-center text-xs text-mute">{t('cart.paymentNote')}</p>
    </div>
  )
}
