import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Money } from '@/lib/api/types'

/**
 * Ligne de panier local : un produit standard (variantId) OU une création du Custom Studio (customizationId),
 * comme la contrainte XOR de cart_item (RG-01).
 */
export interface LocalCartLine {
  /** Clé de fusion : « v:<variantId> » ou « c:<customizationId> ». */
  key: string
  variantId?: number
  customizationId?: string
  productSlug?: string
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
}

const MAX_PER_LINE = 10

/**
 * Panier local (Sprint 1-2) : mémorise les ajouts depuis la fiche produit et le Custom Studio.
 * Au Sprint 3, il sera synchronisé avec l'API /cart (jeton panier) qui recalcule prix et stock.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (line, quantity = 1) =>
        set((state) => {
          const existing = state.lines.find((l) => l.key === line.key)
          if (existing) {
            return {
              lines: state.lines.map((l) =>
                l.key === line.key ? { ...l, quantity: Math.min(MAX_PER_LINE, l.quantity + quantity) } : l,
              ),
            }
          }
          return { lines: [...state.lines, { ...line, quantity: Math.min(MAX_PER_LINE, quantity) }] }
        }),
    }),
    {
      name: 'nc.cart',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // v0 (Sprint 1) : lignes sans clé → clé dérivée de la variante
      migrate: (persisted, version) => {
        const state = persisted as { lines?: (Omit<LocalCartLine, 'key'> & { key?: string })[] }
        if (version === 0 && state.lines) {
          state.lines = state.lines.map((l) => ({ ...l, key: l.key ?? `v:${l.variantId}` }))
        }
        return state as CartState
      },
    },
  ),
)
