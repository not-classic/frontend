import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { Reveal } from '@/components/motion/Reveal'
import { SplitText } from '@/components/motion/SplitText'
import { ProductCard } from '@/components/shop/ProductCard'
import { Modal } from '@/components/ui/Modal'
import { usePageTitle } from '@/i18n/live'
import { useFacets, useProducts, type CollectionType, type Facets, type ProductFilters } from '@/lib/api/catalog'
import { sizeName } from '@/lib/format/size'

const SORTS = [
  { value: 'createdAt,desc', key: 'shop.sortNewest' },
  { value: 'price,asc', key: 'shop.sortPriceAsc' },
  { value: 'price,desc', key: 'shop.sortPriceDesc' },
] as const

/** Les filtres vivent dans l'URL : partageables, compatibles retour arrière, et pré-rendables plus tard. */
function readFilters(params: URLSearchParams): ProductFilters {
  const num = (k: string) => {
    const v = params.get(k)
    return v && /^\d+$/.test(v) ? Number(v) : undefined
  }
  return {
    category: params.get('category') ?? undefined,
    collection: params.get('collection') ?? undefined,
    collectionType: (params.get('collectionType') as CollectionType | null) ?? undefined,
    color: params.getAll('color'),
    size: params.getAll('size'),
    minPrice: num('minPrice'),
    maxPrice: num('maxPrice'),
    inStock: params.get('inStock') === 'true' ? true : undefined,
    exclusive: params.get('exclusive') === 'true' ? true : undefined,
    sort: params.get('sort') ?? undefined,
  }
}

export default function ShopPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => readFilters(params), [params])
  const { data: facets } = useFacets()
  const products = useProducts(filters)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const items = products.data?.pages.flatMap((p) => p.content) ?? []
  const total = products.data?.pages[0]?.page.totalElements
  const collection = facets?.collections.find((c) => c.slug === filters.collection)
  usePageTitle(collection?.name ?? t('shop.title'))
  const activeFilterCount =
    (filters.color?.length ?? 0) + (filters.size?.length ?? 0) +
    (filters.minPrice !== undefined || filters.maxPrice !== undefined ? 1 : 0) + (filters.inStock ? 1 : 0)

  /** Remplace une dimension de filtre en conservant les autres ; la pagination repart de zéro. */
  const update = (changes: Record<string, string | string[] | undefined>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      next.delete(key)
      if (Array.isArray(value)) value.forEach((v) => next.append(key, v))
      else if (value !== undefined && value !== '') next.set(key, value)
    }
    setParams(next, { replace: true })
  }

  const tab = (label: string, active: boolean, changes: Record<string, string | undefined>) => (
    <li key={label}>
      <button
        type="button"
        aria-pressed={active}
        onClick={() => update({ category: undefined, collectionType: undefined, collection: undefined, exclusive: undefined, ...changes })}
        className={`label whitespace-nowrap border-b pb-2 transition-colors duration-500 ${
          active ? 'border-signal text-paper' : 'border-transparent text-mute hover:text-paper'
        }`}
      >
        {label}
      </button>
    </li>
  )

  const noScope = !filters.category && !filters.collectionType && !filters.collection && !filters.exclusive

  return (
    <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-32 md:px-10 md:pt-44">
      <Reveal>
        {collection ? (
          <>
            <p className={`label mb-4 ${collection.type === 'LIMITED_EDITION' ? 'text-signal' : 'text-mute'}`}>
              {collection.type === 'LIMITED_EDITION' ? t('product.limited') : t('shop.collectionLabel')}
            </p>
            <h1 className="text-6xl md:text-8xl xl:text-9xl">{collection.name}</h1>
            {collection.description && <p className="mt-8 max-w-xl text-lg text-mute">{collection.description}</p>}
          </>
        ) : (
          <>
            <SplitText text={t('shop.title')} className="text-6xl md:text-8xl xl:text-9xl" trigger="mount" />
            <p className="mt-8 max-w-xl text-lg text-mute">{t('shop.intro')}</p>
          </>
        )}
      </Reveal>

      <div className="sticky top-16 z-30 -mx-5 mt-14 border-b border-ink-line bg-ink/95 px-5 backdrop-blur-sm md:top-20 md:-mx-10 md:px-10">
        <div className="flex items-center justify-between gap-6 py-4">
          <nav aria-label={t('shop.title')} className="-mb-px min-w-0 overflow-x-auto">
            <ul className="flex gap-6 md:gap-8">
              {tab(t('shop.all'), noScope, {})}
              {facets?.categories.map((c) => tab(c.name, filters.category === c.slug, { category: c.slug }))}
              {tab(t('shop.limited'), filters.collectionType === 'LIMITED_EDITION', { collectionType: 'LIMITED_EDITION' })}
              {tab(t('shop.special'), filters.collectionType === 'SPECIAL', { collectionType: 'SPECIAL' })}
            </ul>
          </nav>
          <div className="flex shrink-0 items-center gap-5">
            <label className="hidden items-center gap-3 md:flex">
              <span className="label text-mute">{t('shop.sort')}</span>
              <select
                value={filters.sort ?? 'createdAt,desc'}
                onChange={(e) => update({ sort: e.target.value === 'createdAt,desc' ? undefined : e.target.value })}
                className="label cursor-pointer bg-transparent py-1 text-paper outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value} className="bg-ink">
                    {t(s.key)}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => setFiltersOpen(true)} className="label hover:text-signal">
              {t('shop.filters')}
              {activeFilterCount > 0 && <span className="ml-2 text-signal">({activeFilterCount})</span>}
            </button>
          </div>
        </div>
      </div>

      {total !== undefined && (
        <p className="label mt-8 text-mute" aria-live="polite">
          {t('shop.results', { count: total })}
        </p>
      )}

      {products.isError ? (
        <div className="py-24">
          <p className="text-mute">{t('common.error')}</p>
          <button type="button" onClick={() => void products.refetch()} className="btn-ghost mt-6">
            {t('common.retry')}
          </button>
        </div>
      ) : items.length === 0 && !products.isPending ? (
        <div className="py-24">
          <p className="text-3xl font-display uppercase">{t('shop.empty')}</p>
          <p className="mt-4 text-mute">{t('shop.emptyHint')}</p>
          <Link to="/shop" className="btn-ghost mt-8">
            {t('shop.clear')}
          </Link>
        </div>
      ) : (
        <div
          className={`mt-8 grid grid-cols-2 gap-x-4 gap-y-12 transition-opacity duration-500 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4 ${
            products.isPlaceholderData ? 'opacity-50' : ''
          }`}
        >
          {products.isPending
            ? Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[3/4] animate-pulse bg-ink-soft" />)
            : items.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}
        </div>
      )}

      {products.hasNextPage && (
        <div className="mt-16 flex justify-center">
          <button
            type="button"
            onClick={() => void products.fetchNextPage()}
            disabled={products.isFetchingNextPage}
            className="btn-ghost"
          >
            {products.isFetchingNextPage ? t('common.loading') : t('shop.loadMore')}
          </button>
        </div>
      )}

      {facets && (
        <FiltersPanel
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          facets={facets}
          filters={filters}
          onChange={update}
          resultCount={total}
        />
      )}
    </div>
  )
}

interface FiltersPanelProps {
  open: boolean
  onClose: () => void
  facets: Facets
  filters: ProductFilters
  onChange: (changes: Record<string, string | string[] | undefined>) => void
  resultCount?: number
}

/** Filtres taille, couleur, prix, disponibilité et tri (EF-08) ; appliqués en direct. */
function FiltersPanel({ open, onClose, facets, filters, onChange, resultCount }: FiltersPanelProps) {
  const { t } = useTranslation()
  const toggle = (key: 'color' | 'size', value: string) => {
    const current = filters[key] ?? []
    onChange({ [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] })
  }

  return (
    <Modal open={open} onClose={onClose} title={t('shop.filters')} variant="panel">
      <div className="flex flex-col gap-10">
        <fieldset className="md:hidden">
          <legend className="label mb-4 text-mute">{t('shop.sort')}</legend>
          <div className="flex flex-col gap-3">
            {SORTS.map((s) => (
              <label key={s.value} className="flex cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="sort"
                  className="accent-[#E30613]"
                  checked={(filters.sort ?? 'createdAt,desc') === s.value}
                  onChange={() => onChange({ sort: s.value === 'createdAt,desc' ? undefined : s.value })}
                />
                {t(s.key)}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label mb-4 text-mute">{t('shop.color')}</legend>
          <div className="flex flex-wrap gap-3">
            {facets.colors.map((c) => {
              const active = filters.color?.includes(c.code) ?? false
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle('color', c.code)}
                  className={`flex items-center gap-2 border px-3 py-2 text-sm transition-colors ${
                    active ? 'border-paper' : 'border-ink-line hover:border-mute'
                  }`}
                >
                  <span className="h-3.5 w-3.5 rounded-full border border-paper/30" style={{ backgroundColor: c.hex }} />
                  {c.name}
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label mb-4 text-mute">{t('shop.size')}</legend>
          <div className="grid grid-cols-4 gap-2">
            {facets.sizes.map((s) => {
              const active = filters.size?.includes(s.label) ?? false
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle('size', s.label)}
                  className={`h-11 border text-sm transition-colors ${
                    active ? 'border-paper bg-paper text-ink' : 'border-ink-line hover:border-mute'
                  }`}
                >
                  {sizeName(s.label, t)}
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label mb-4 text-mute">{t('shop.price')}</legend>
          <div className="grid grid-cols-2 gap-3">
            {(['minPrice', 'maxPrice'] as const).map((k) => (
              <label key={k} className="flex flex-col gap-2">
                <span className="text-xs text-mute">{t(k === 'minPrice' ? 'shop.min' : 'shop.max')}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1000}
                  defaultValue={filters[k]}
                  onBlur={(e) => onChange({ [k]: e.target.value || undefined })}
                  className="h-11 border border-ink-line bg-transparent px-3 tabular-nums outline-none focus:border-paper"
                />
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span>{t('shop.inStock')}</span>
          <input
            type="checkbox"
            className="h-5 w-5 accent-[#E30613]"
            checked={filters.inStock ?? false}
            onChange={(e) => onChange({ inStock: e.target.checked ? 'true' : undefined })}
          />
        </label>

        <div className="flex gap-3 border-t border-ink-line pt-8">
          <button
            type="button"
            className="btn-ghost flex-1"
            onClick={() => onChange({ color: [], size: [], minPrice: undefined, maxPrice: undefined, inStock: undefined })}
          >
            {t('shop.clear')}
          </button>
          <button type="button" className="btn-signal flex-1" onClick={onClose}>
            {t('shop.apply')}
            {resultCount !== undefined && ` (${resultCount})`}
          </button>
        </div>
      </div>
    </Modal>
  )
}
