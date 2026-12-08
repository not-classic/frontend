import type { Money } from '@/lib/api/types'

const FRACTION_DIGITS: Record<Money['currency'], number> = { XOF: 0, EUR: 2 }

/** Formate un montant en unités mineures : 15000 XOF → « 15 000 F CFA », 2500 EUR → « 25,00 € ». */
export function formatMoney(money: Money, locale: string = 'fr'): string {
  const digits = FRACTION_DIGITS[money.currency]
  const value = money.amount / 10 ** digits
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'fr-FR', {
    style: 'currency',
    currency: money.currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}
