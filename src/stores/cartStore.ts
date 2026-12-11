import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { currentLanguage, type Language } from '@/i18n'
import type { Money } from '@/lib/api/types'

/**
 * Ligne de panier local : un produit standard (variantId), une création du Custom Studio (customizationId)
 * OU un billet OUR EVENTS (ticketTierId, avec la variante de l'article inclus), comme la contrainte de cart_item.
 */
export interface LocalCartLine {
  /** Clé de fusion : « v:<variantId> », « c:<customizationId> » ou « t:<tierId>:<variantId> ». */
  key: string
  variantId?: number
  customizationId?: string
  ticketTierId?: number
  eventSlug?: string
  /** Article NOT CLASSIC inclus dans le billet (ex. « Essential Tee — Noir »). */
  includedItem?: string
  /** Plafond de la ligne (billets : maximum par commande). */
  maxQuantity?: number
  productSlug?: string
  name: string
  colorName: string
  sizeLabel: string
  imageUrl?: string
  unitPrice: Money
  quantity: number
  /** Langue des textes mémorisés ; si elle diffère de celle du site, ils sont retraduits (useCartTranslation). */
  lang?: Language
}

interface CartState {
  lines: LocalCartLine[]
  add: (line: Omit<LocalCartLine, 'quantity' | 'lang'>, quantity?: number) => void
  /** Remplace les textes des lignes par leur version dans la langue donnée. */
  translate: (lang: Language, texts: Record<string, Partial<Pick<LocalCartLine, 'name' | 'colorName' | 'includedItem'>>>) => void
  setQuantity: (key: string, quantity: number) => void
  remove: (key: string) => void
  clear: () => void
  /** Après une commande : retire seulement les lignes commandées (articles OU billets). */
  clearGroup: (group: CartGroup) => void
}

/** Deux parcours distincts : articles (livrés) et billets (dématérialisés). */
export type CartGroup = 'items' | 'tickets'

export function lineGroup(line: Pick<LocalCartLine, 'ticketTierId'>): CartGroup {
  return line.ticketTierId ? 'tickets' : 'items'
}

export const MAX_PER_LINE = 10

export function lineMax(line: Pick<LocalCartLine, 'maxQuantity'>): number {
  return Math.min(MAX_PER_LINE, line.maxQuantity ?? MAX_PER_LINE)
}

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
                l.key === line.key ? { ...l, quantity: Math.min(lineMax(l), l.quantity + quantity) } : l,
              ),
            }
          }
          return { lines: [...state.lines, { ...line, lang: currentLanguage(), quantity: Math.min(lineMax(line), quantity) }] }
        }),
      translate: (lang, texts) =>
        set((state) => ({ lines: state.lines.map((l) => (texts[l.key] ? { ...l, ...texts[l.key], lang } : l)) })),
      setQuantity: (key, quantity) =>
        set((state) => ({
          lines: state.lines.map((l) => (l.key === key ? { ...l, quantity: Math.max(1, Math.min(lineMax(l), quantity)) } : l)),
        })),
      remove: (key) => set((state) => ({ lines: state.lines.filter((l) => l.key !== key) })),
      clear: () => set({ lines: [] }),
      clearGroup: (group) => set((state) => ({ lines: state.lines.filter((l) => lineGroup(l) !== group) })),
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

/** Ouverture du tiroir panier (non persistée) : depuis le header ou juste après un ajout. */
export const useCartDrawer = create<{ open: boolean; openCart: () => void; closeCart: () => void }>()((set) => ({
  open: false,
  openCart: () => set({ open: true }),
  closeCart: () => set({ open: false }),
}))

/** Sous-total local par devise (une seule devise en pratique : XOF). */
export function cartSubtotal(lines: LocalCartLine[]): Money | null {
  if (lines.length === 0) return null
  const currency = lines[0]!.unitPrice.currency
  return { currency, amount: lines.reduce((sum, l) => sum + l.unitPrice.amount * l.quantity, 0) }
}
