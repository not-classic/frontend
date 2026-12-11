import { useTranslation } from 'react-i18next'
import { CartSections } from '@/components/cart/CartSummary'
import { EmptyCart } from '@/components/cart/CartDrawer'
import { SplitText } from '@/components/motion/SplitText'
import { usePageTitle } from '@/i18n/live'
import { useCartStore } from '@/stores/cartStore'

/** Page panier (EF-29) : vérifier, modifier les quantités, supprimer. */
export default function CartPage() {
  const { t } = useTranslation()
  usePageTitle(t('cart.title'))
  const empty = useCartStore((s) => s.lines.length === 0)
  return (
    <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 md:px-10 md:pt-44">
      <SplitText text={t('cart.title')} className="text-6xl md:text-8xl xl:text-9xl" trigger="mount" />
      {empty ? (
        <EmptyCart />
      ) : (
        <div className="mt-14">
          <CartSections />
        </div>
      )}
    </div>
  )
}
