import { useTranslation } from 'react-i18next'
import { CartLines } from '@/components/cart/CartLines'
import { CartSummary } from '@/components/cart/CartSummary'
import { EmptyCart } from '@/components/cart/CartDrawer'
import { SplitText } from '@/components/motion/SplitText'
import { useCartStore } from '@/stores/cartStore'

/** Page panier (EF-29) : vérifier, modifier les quantités, supprimer. */
export default function CartPage() {
  const { t } = useTranslation()
  const empty = useCartStore((s) => s.lines.length === 0)
  return (
    <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 md:px-10 md:pt-44">
      <SplitText text={t('cart.title')} className="text-6xl md:text-8xl xl:text-9xl" trigger="mount" />
      {empty ? (
        <EmptyCart />
      ) : (
        <div className="mt-14 grid gap-12 lg:grid-cols-[1.6fr_1fr] lg:gap-20">
          <CartLines />
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <CartSummary />
          </aside>
        </div>
      )}
    </div>
  )
}
