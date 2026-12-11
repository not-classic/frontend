import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Price } from '@/components/shop/Price'
import { sizeName } from '@/lib/format/size'
import { lineGroup, lineMax, useCartDrawer, useCartStore, type CartGroup, type LocalCartLine } from '@/stores/cartStore'
import { STUDIO_BACKDROP } from '@/studio/constants'

/** Lignes du panier : visuel, détails, quantité (− / +), suppression, total de ligne. */
export function CartLines({ compact = false, group }: { compact?: boolean; group?: CartGroup }) {
  const all = useCartStore((s) => s.lines)
  const lines = group ? all.filter((l) => lineGroup(l) === group) : all
  const reduce = useReducedMotion()
  return (
    <ul className="divide-y divide-ink-line border-y border-ink-line">
      <AnimatePresence initial={false}>
        {lines.map((line) => (
          <motion.li
            key={line.key}
            layout={!reduce}
            initial={reduce ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24, height: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <CartLine line={line} compact={compact} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

function CartLine({ line, compact }: { line: LocalCartLine; compact: boolean }) {
  const { t } = useTranslation()
  const setQuantity = useCartStore((s) => s.setQuantity)
  const remove = useCartStore((s) => s.remove)
  const closeCart = useCartDrawer((s) => s.closeCart)
  const isCreation = Boolean(line.customizationId)
  const isTicket = Boolean(line.ticketTierId)
  const href = line.eventSlug ? `/events/${line.eventSlug}` : line.productSlug ? `/shop/${line.productSlug}` : '/studio'
  const total = { ...line.unitPrice, amount: line.unitPrice.amount * line.quantity }

  return (
    <div className={`flex gap-4 py-5 ${compact ? '' : 'md:gap-6'}`}>
      <Link
        to={href}
        onClick={closeCart}
        className={`shrink-0 overflow-hidden ${compact ? 'h-28 w-[5.6rem]' : 'h-36 w-28 md:h-44 md:w-36'}`}
        style={{ backgroundColor: isCreation ? STUDIO_BACKDROP : '#1c1c1c' }}
      >
        {line.imageUrl && <img src={line.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {isCreation && <p className="label mb-1 text-[0.6rem] text-signal">{t('cart.creation')}</p>}
            {isTicket && <p className="label mb-1 text-[0.6rem] text-signal">{t('cart.ticket')}</p>}
            <Link to={href} onClick={closeCart} className="block truncate text-sm font-semibold hover:text-signal">
              {line.name}
            </Link>
            {isTicket ? (
              <p className="mt-1 text-xs text-mute">
                {line.colorName}
                {line.includedItem && (
                  <span className="block">
                    + {line.includedItem} · {t('cart.size')} {sizeName(line.sizeLabel, t)}
                  </span>
                )}
              </p>
            ) : (
              <p className="mt-1 text-xs text-mute">
                {line.colorName} · {t('cart.size')} {sizeName(line.sizeLabel, t)}
              </p>
            )}
          </div>
          <Price money={total} className="shrink-0 text-sm" />
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <div className="flex items-center border border-ink-line" role="group" aria-label={t('cart.quantityOf', { name: line.name })}>
            <button
              type="button"
              aria-label={t('cart.decrease')}
              disabled={line.quantity <= 1}
              onClick={() => setQuantity(line.key, line.quantity - 1)}
              className="h-9 w-9 text-lg transition-colors hover:bg-ink-soft disabled:opacity-30"
            >
              −
            </button>
            <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">{line.quantity}</span>
            <button
              type="button"
              aria-label={t('cart.increase')}
              disabled={line.quantity >= lineMax(line)}
              onClick={() => setQuantity(line.key, line.quantity + 1)}
              className="h-9 w-9 text-lg transition-colors hover:bg-ink-soft disabled:opacity-30"
            >
              +
            </button>
          </div>
          <button type="button" onClick={() => remove(line.key)} className="label text-[0.65rem] text-mute underline-offset-4 hover:text-signal hover:underline">
            {t('cart.remove')}
          </button>
        </div>
      </div>
    </div>
  )
}
