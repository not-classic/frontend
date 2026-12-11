import { useTranslation } from 'react-i18next'
import type { CollectionRef } from '@/lib/api/catalog'

interface Props {
  exclusive: boolean
  available: boolean
  collections: CollectionRef[]
  className?: string
}

/** Badges sobres : le rouge est réservé à la rareté (édition limitée), le reste en blanc / gris. */
export function ProductBadges({ exclusive, available, collections, className = '' }: Props) {
  const { t } = useTranslation()
  const limited = collections.some((c) => c.type === 'LIMITED_EDITION')
  const special = !limited && collections.some((c) => c.type === 'SPECIAL')
  if (!limited && !special && !exclusive && available) return null
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {!available && <li className="label bg-paper px-2 py-1 text-[0.6rem] text-ink">{t('product.soldOut')}</li>}
      {limited && <li className="label bg-signal px-2 py-1 text-[0.6rem] text-paper">{t('product.limited')}</li>}
      {special && <li className="label border border-paper/30 bg-ink/75 px-2 py-1 text-[0.6rem] text-paper backdrop-blur-sm">{t('product.special')}</li>}
      {exclusive && !limited && (
        <li className="label border border-paper/30 bg-ink/75 px-2 py-1 text-[0.6rem] text-paper backdrop-blur-sm">{t('product.exclusive')}</li>
      )}
    </ul>
  )
}
