import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { ProductCard as ProductCardData } from '@/lib/api/catalog'
import { Price } from './Price'
import { ProductBadges } from './ProductBadges'

interface Props {
  product: ProductCardData
  /** Les premières cartes visibles sont chargées en priorité (LCP). */
  priority?: boolean
}

/** Carte produit : photo plein cadre 3:4, visuel de survol en fondu lent (desktop), informations minimales. */
export function ProductCard({ product, priority = false }: Props) {
  const { t } = useTranslation()
  const { image, hoverImage } = product
  return (
    <article className="group">
      <Link to={`/shop/${product.slug}`} className="block" data-cursor={t('home.view')}>
        <div className="relative aspect-[3/4] overflow-hidden bg-ink-soft">
          {image && (
            <img
              src={image.url}
              alt={image.alt ?? product.name}
              width={image.width}
              height={image.height}
              loading={priority ? 'eager' : 'lazy'}
              decoding="async"
              className={`absolute inset-0 h-full w-full object-cover transition duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] ${
                product.available ? '' : 'opacity-50 grayscale'
              }`}
            />
          )}
          {hoverImage && (
            <img
              src={hoverImage.url}
              alt=""
              aria-hidden
              loading="lazy"
              decoding="async"
              className="absolute inset-0 hidden h-full w-full object-cover opacity-0 transition-opacity duration-700 md:block md:group-hover:opacity-100"
            />
          )}
          <ProductBadges
            exclusive={product.exclusive}
            available={product.available}
            collections={product.collections}
            className="absolute left-3 top-3"
          />
        </div>
        <div className="mt-4 flex items-start justify-between gap-4">
          <h3 className="font-sans text-sm font-semibold normal-case leading-snug tracking-normal">{product.name}</h3>
          <Price money={product.price} className="shrink-0 text-sm text-mute" />
        </div>
        {product.colors.length > 1 && (
          <ul className="mt-2 flex gap-1.5" aria-label={product.colors.map((c) => c.name).join(', ')}>
            {product.colors.map((c) => (
              <li key={c.id} className="h-2.5 w-2.5 rounded-full border border-paper/30" style={{ backgroundColor: c.hex }} />
            ))}
          </ul>
        )}
      </Link>
    </article>
  )
}
