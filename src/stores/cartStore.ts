import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Money } from '@/lib/api/types'

export interface LocalCartLine {
  variantId: number
  productSlug: string
  name: string
  colorName: string
  sizeLabel: string
  imageUrl?: string
  unitPrice: Money
  quantity: number
}

interface CartState {
  lines: LocalCartLine[]
  add: (line: Omit<LocalCartLine, 'quantity'>, quantity?: number) => void
  count: () => number
}

const MAX_PER_LINE = 10

/**
 * Panier local (Sprint 1) : mémorise les ajouts depuis la fiche produit.
 * Au Sprint 3, il sera synchronisé avec l'API /cart (jeton panier) qui recalcule prix et stock.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set, getState) => ({
      lines: [],
      add: (line, quantity = 1) =>
        set((state) => {
          const existing = state.lines.find((l) => l.variantId === line.variantId)
          if (existing) {
            return {
              lines: state.lines.map((l) =>
                l.variantId === line.variantId
                  ? { ...l, quantity: Math.min(MAX_PER_LINE, l.quantity + quantity) }
                  : l,
              ),
            }
          }
          return { lines: [...state.lines, { ...line, quantity: Math.min(MAX_PER_LINE, quantity) }] }
        }),
      count: () => getState().lines.reduce((sum, l) => sum + l.quantity, 0),
    }),
    { name: 'nc.cart', storage: createJSONStorage(() => localStorage) },
  ),
)
