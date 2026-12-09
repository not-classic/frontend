import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Modal } from '@/components/ui/Modal'
import { useCartDrawer, useCartStore } from '@/stores/cartStore'
import { CartLines } from './CartLines'
import { CartSummary } from './CartSummary'

/** Tiroir panier : s'ouvre depuis le header et après chaque ajout (fiche produit, Custom Studio). */
export function CartDrawer() {
  const { t } = useTranslation()
  const open = useCartDrawer((s) => s.open)
  const closeCart = useCartDrawer((s) => s.closeCart)
  const empty = useCartStore((s) => s.lines.length === 0)

  return (
    <Modal open={open} onClose={closeCart} title={t('cart.title')} variant="panel">
      {empty ? (
        <EmptyCart onNavigate={closeCart} />
      ) : (
        <div className="flex flex-col gap-8">
          <CartLines compact />
          <CartSummary />
          <Link to="/panier" onClick={closeCart} className="btn-ghost w-full">
            {t('cart.viewCart')}
          </Link>
        </div>
      )}
    </Modal>
  )
}

export function EmptyCart({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="py-10">
      <p className="font-display text-4xl uppercase">{t('cart.empty')}</p>
      <p className="mt-4 text-mute">{t('cart.emptyHint')}</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link to="/shop" onClick={onNavigate} className="btn-signal">{t('home.explore')}</Link>
        <Link to="/studio" onClick={onNavigate} className="btn-ghost">{t('nav.studio')}</Link>
      </div>
    </div>
  )
}
