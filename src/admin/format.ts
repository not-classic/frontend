import type { I18nText } from '@/lib/api/admin'

export function fr(text: I18nText | undefined): string {
  return text?.fr ?? text?.en ?? ''
}

/** Montant en unités mineures → saisie : XOF sans décimales (unité mineure = unité). */
export function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, maximumFractionDigits: currency === 'XOF' ? 0 : 2 }).format(
    currency === 'XOF' ? amount : amount / 100,
  )
}

/** Saisie admin en unités principales (15 000 F CFA, 25,00 €) ↔ stockage en unités mineures. */
export function toMinor(value: number, currency: string): number {
  return currency === 'XOF' ? Math.round(value) : Math.round(value * 100)
}

export function fromMinor(amount: number, currency: string): number {
  return currency === 'XOF' ? amount : amount / 100
}
