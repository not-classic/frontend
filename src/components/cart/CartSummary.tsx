import { useTranslation } from 'react-i18next'
import { Price } from '@/components/shop/Price'
import { cartSubtotal, useCartStore } from '@/stores/cartStore'

/**
 * Sous-total et passage à la commande. Le paiement (checkout, livraison, Mobile Money / carte) arrive au Sprint 3 :
 * le bouton est présent mais indique clairement qu'il n'est pas encore ouvert.
 */
export function CartSummary() {
  const { t } = useTranslation()
  const lines = useCartStore((s) => s.lines)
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
      <button type="button" disabled className="btn-signal w-full cursor-not-allowed opacity-60" aria-describedby="checkout-soon">
        {t('cart.checkout')}
      </button>
      <p id="checkout-soon" className="text-center text-xs text-mute">{t('cart.checkoutSoon')}</p>
    </div>
  )
}
