import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { Lightbox } from '@/components/shop/Lightbox'
import { Price } from '@/components/shop/Price'
import { ProductBadges } from '@/components/shop/ProductBadges'
import { SizeGuideTable } from '@/components/shop/SizeGuideTable'
import { Modal } from '@/components/ui/Modal'
import { usePageTitle } from '@/i18n/live'
import { useProduct, type ProductDetail, type Variant } from '@/lib/api/catalog'
import { sizeName } from '@/lib/format/size'
import { useCartDrawer, useCartStore } from '@/stores/cartStore'

export default function ProductPage() {
  const { slug } = useParams()
  const { t } = useTranslation()
  const { data: product, isPending, isError, error } = useProduct(slug)

  usePageTitle(product?.name)

  if (isPending) {
    return (
      <div className="mx-auto grid max-w-screen-2xl gap-10 px-5 pt-28 md:grid-cols-2 md:px-10 md:pt-32">
        <div className="aspect-[3/4] animate-pulse bg-ink-soft" />
        <div className="h-64 animate-pulse bg-ink-soft" />
      </div>
    )
  }
  if (isError || !product) {
    const notFound = (error as { status?: number } | null)?.status === 404
    return (
      <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-40 md:px-10">
        <h1 className="text-5xl md:text-7xl">{notFound ? t('product.notFound') : t('common.error')}</h1>
        <Link to="/shop" className="btn-ghost mt-10">
          {t('product.backToShop')}
        </Link>
      </div>
    )
  }
  // key : réinitialise la sélection quand on passe d'un produit à l'autre
  return <ProductView key={product.id} product={product} />
}

function ProductView({ product }: { product: ProductDetail }) {
  const { t } = useTranslation()
  const add = useCartStore((s) => s.add)
  const openCart = useCartDrawer((s) => s.openCart)
  const firstAvailable = product.variants.find((v) => v.available) ?? product.variants[0]
  const [colorId, setColorId] = useState<number | undefined>(firstAvailable?.colorId)
  // Taille unique (foulards, casquettes) : déjà choisie, l'ajout au panier est direct
  const [sizeId, setSizeId] = useState<number | undefined>(product.sizes.length === 1 ? product.sizes[0]?.id : undefined)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [addedAt, setAddedAt] = useState<number | null>(null)

  const variantFor = (c?: number, s?: number): Variant | undefined =>
    product.variants.find((v) => v.colorId === c && v.sizeId === s)
  const selected = variantFor(colorId, sizeId)
  const color = product.colors.find((c) => c.id === colorId)
  const size = product.sizes.find((s) => s.id === sizeId)

  // Visuels de la couleur choisie d'abord, puis les visuels communs
  const images = useMemo(() => {
    const imgs = product.media.filter((m) => m.type === 'IMAGE')
    const forColor = imgs.filter((m) => m.colorId === colorId)
    const shared = imgs.filter((m) => m.colorId === undefined || m.colorId === null)
    return forColor.length > 0 ? [...forColor, ...shared] : imgs
  }, [product.media, colorId])

  useEffect(() => {
    if (addedAt === null) return
    const timer = window.setTimeout(() => setAddedAt(null), 3000)
    return () => window.clearTimeout(timer)
  }, [addedAt])

  const canAdd = selected?.available ?? false
  const addToCart = () => {
    if (!selected || !selected.available || !color || !size) return
    add({
      key: `v:${selected.id}`,
      variantId: selected.id,
      productSlug: product.slug,
      name: product.name,
      colorName: color.name,
      sizeLabel: size.label,
      imageUrl: images[0]?.url,
      unitPrice: selected.price,
    })
    setAddedAt(Date.now())
    openCart()
  }

  return (
    <div className="mx-auto max-w-screen-2xl px-0 pb-32 pt-16 md:grid md:grid-cols-[1.3fr_1fr] md:gap-12 md:px-10 md:pt-28 xl:gap-20">
      {/* Galerie : défilement horizontal sur mobile, empilée sur desktop */}
      <section aria-label={t('product.gallery')}>
        <ul className="flex snap-x snap-mandatory overflow-x-auto md:grid md:grid-cols-2 md:gap-3 md:overflow-visible">
          {images.map((m, i) => (
            <li key={m.id} className={`w-full shrink-0 snap-center ${i === 0 ? 'md:col-span-2' : ''}`}>
              <button
                type="button"
                onClick={() => setLightboxIndex(i)}
                aria-label={`${t('product.zoom')} ${i + 1}`}
                className="block w-full cursor-zoom-in bg-ink-soft"
              >
                <img
                  src={m.url}
                  alt={m.alt ?? product.name}
                  width={m.width}
                  height={m.height}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  className="aspect-[3/4] w-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
        {images.length > 1 && (
          <p className="label mt-3 px-5 text-mute md:hidden">
            {t('product.galleryPosition', { index: 1, total: images.length })} →
          </p>
        )}
      </section>

      <section className="px-5 pt-10 md:px-0 md:pt-0">
        <div className="md:sticky md:top-28">
          <ProductBadges exclusive={product.exclusive} available={product.available} collections={product.collections} />
          <p className="label mt-6 text-mute">{product.category.name}</p>
          <h1 className="mt-3 text-5xl md:text-6xl">{product.name}</h1>
          <Price money={selected?.price ?? product.price} className="mt-5 block text-xl" />

          {/* Couleur */}
          <fieldset className="mt-10">
            <legend className="label mb-4">
              {t('product.color')} <span className="ml-2 normal-case tracking-normal text-mute">{color?.name}</span>
            </legend>
            <div className="flex flex-wrap gap-3">
              {product.colors.map((c) => {
                const anyAvailable = product.variants.some((v) => v.colorId === c.id && v.available)
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={c.id === colorId}
                    aria-label={c.name}
                    title={c.name}
                    onClick={() => {
                      setColorId(c.id)
                      if (sizeId !== undefined && !variantFor(c.id, sizeId)) setSizeId(undefined)
                    }}
                    className={`relative h-10 w-10 rounded-full border-2 transition-colors ${
                      c.id === colorId ? 'border-paper' : 'border-transparent hover:border-mute'
                    } ${anyAvailable ? '' : 'opacity-40'}`}
                  >
                    <span className="absolute inset-1 rounded-full border border-paper/20" style={{ backgroundColor: c.hex }} />
                  </button>
                )
              })}
            </div>
          </fieldset>

          {/* Taille */}
          <fieldset className="mt-8">
            <div className="mb-4 flex items-center justify-between">
              <legend className="label">{t('product.size')}</legend>
              {product.sizeGuide && (
                <button type="button" onClick={() => setGuideOpen(true)} className="label border-b border-mute pb-0.5 text-mute hover:text-paper">
                  {t('product.sizeGuide')}
                </button>
              )}
            </div>
            <div className="grid grid-cols-5 gap-2">
              {product.sizes.map((s) => {
                const v = variantFor(colorId, s.id)
                const soldOut = !v || !v.available
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={s.id === sizeId}
                    disabled={!v}
                    onClick={() => setSizeId(s.id)}
                    aria-label={soldOut ? `${sizeName(s.label, t)} — ${t('product.soldOut')}` : sizeName(s.label, t)}
                    className={`h-12 border text-sm transition-colors ${
                      s.id === sizeId ? 'border-paper bg-paper text-ink' : 'border-ink-line hover:border-mute'
                    } ${soldOut ? 'text-mute line-through decoration-signal' : ''} disabled:cursor-not-allowed disabled:opacity-30`}
                  >
                    {sizeName(s.label, t)}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <StockMessage variant={selected} />

          <button type="button" onClick={addToCart} disabled={!canAdd} className="btn-signal mt-6 w-full disabled:cursor-not-allowed disabled:bg-ink-line disabled:text-mute">
            {selected && !selected.available ? t('product.soldOut') : sizeId === undefined ? t('product.chooseSize') : t('product.addToCart')}
          </button>
          <p aria-live="polite" className="label mt-4 h-4 text-signal">
            {addedAt !== null && t('product.added')}
          </p>

          <div className="mt-10 divide-y divide-ink-line border-y border-ink-line">
            {product.description && <Detail title={t('product.description')} open>{product.description}</Detail>}
            {(product.composition || product.fabricDetails) && (
              <Detail title={t('product.composition')}>
                {product.composition && <p className="font-semibold text-paper">{product.composition}</p>}
                {product.fabricDetails && <p className="mt-2">{product.fabricDetails}</p>}
              </Detail>
            )}
            <Detail title={t('product.delivery')}>{t('product.deliveryBody')}</Detail>
          </div>
        </div>
      </section>

      <Lightbox images={images} index={lightboxIndex} onIndexChange={setLightboxIndex} productName={product.name} />
      {product.sizeGuide && (
        <Modal open={guideOpen} onClose={() => setGuideOpen(false)} title={t('product.sizeGuide')}>
          <SizeGuideTable guide={product.sizeGuide} />
        </Modal>
      )}
    </div>
  )
}

function StockMessage({ variant }: { variant?: Variant }) {
  const { t } = useTranslation()
  if (!variant) return <div className="mt-6 h-5" />
  const text =
    variant.stockLevel === 'SOLD_OUT'
      ? t('product.soldOut')
      : variant.stockLevel === 'LOW_STOCK'
        ? t('product.lowStock', { count: variant.remaining ?? 1 })
        : t('product.inStock')
  return (
    <p className={`label mt-6 h-5 ${variant.stockLevel === 'IN_STOCK' ? 'text-mute' : 'text-signal'}`} aria-live="polite">
      {text}
    </p>
  )
}

function Detail({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="group py-5" open={open}>
      <summary className="label flex cursor-pointer list-none items-center justify-between">
        {title}
        <span aria-hidden className="text-mute transition-transform duration-500 group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="mt-4 text-sm leading-relaxed text-mute">{children}</div>
    </details>
  )
}
