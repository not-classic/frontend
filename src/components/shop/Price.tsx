import { useTranslation } from 'react-i18next'
import { formatMoney } from '@/lib/format/money'
import type { Money } from '@/lib/api/types'

export function Price({ money, className = '' }: { money: Money; className?: string }) {
  const { i18n } = useTranslation()
  return <span className={`tabular-nums ${className}`}>{formatMoney(money, i18n.resolvedLanguage)}</span>
}
