import { keepPreviousData, queryOptions, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { keepAcrossLanguages, useLang } from '@/i18n/live'
import { get } from './client'
import type { Money, Page } from './types'

// ---------- Types (miroir des DTO publics de /api/v1/catalog et /api/v1/home) ----------

export type CollectionType = 'STANDARD' | 'LIMITED_EDITION' | 'SPECIAL'
export type StockLevel = 'IN_STOCK' | 'LOW_STOCK' | 'SOLD_OUT'

export interface Category {
  id: number
  slug: string
  name: string
}

export interface Color {
  id: number
  code: string
  name: string
  hex: string
}

export interface Size {
  id: number
  label: string
}

export interface Media {
  id: number
  url: string
  type: 'IMAGE' | 'VIDEO'
  view: 'FRONT' | 'BACK' | 'DETAIL' | 'LIFESTYLE'
  alt?: string
  width?: number
  height?: number
  colorId?: number
}

export interface CollectionRef {
  slug: string
  name: string
  type: CollectionType
}

export interface Collection {
  id: number
  slug: string
  name: string
  description?: string
  type: CollectionType
  launchDate?: string
  endDate?: string
  featured: boolean
  coverMediaUrl?: string
}

export interface ProductCard {
  id: number
  slug: string
  name: string
  price: Money
  category: string
  exclusive: boolean
  available: boolean
  collections: CollectionRef[]
  image?: Media
  hoverImage?: Media
  colors: Color[]
}

export interface Variant {
  id: number
  sku: string
  colorId: number
  sizeId: number
  price: Money
  available: boolean
  stockLevel: StockLevel
  remaining?: number
}

export interface SizeGuide {
  measurements: {
    unit?: string
    columns?: { key: string; label: Record<string, string> }[]
    rows?: { size: string; values: Record<string, number> }[]
  }
  note?: string
}

export interface ProductDetail {
  id: number
  slug: string
  name: string
  description?: string
  composition?: string
  fabricDetails?: string
  price: Money
  category: Category
  garmentType: { code: string; name: string }
  exclusive: boolean
  available: boolean
  collections: CollectionRef[]
  media: Media[]
  colors: Color[]
  sizes: Size[]
  variants: Variant[]
  sizeGuide?: SizeGuide
}

export interface Facets {
  categories: Category[]
  collections: Collection[]
  colors: Color[]
  sizes: Size[]
}

export interface Home {
  hero: { type: 'IMAGE' | 'VIDEO'; mediaUrl?: string; posterUrl?: string }
  collections: Collection[]
  exclusives: ProductCard[]
  latest: ProductCard[]
  philosophy: { title?: string; body?: string }
}

export interface ProductFilters {
  category?: string
  collection?: string
  collectionType?: CollectionType
  color?: string[]
  size?: string[]
  minPrice?: number
  maxPrice?: number
  inStock?: boolean
  exclusive?: boolean
  sort?: string
}

// ---------- Hooks ----------

const PAGE_SIZE = 12

/** Visuel principal de secours (API coupée ou réglage vide). */
export const FALLBACK_HERO = '/brand/hero.webp'

/** La langue fait partie de la clé de cache : changer FR/EN recharge les textes traduits, sans vider l'écran. */
export const homeQuery = (lang: string) =>
  queryOptions({ queryKey: ['home', lang], queryFn: () => get<Home>('/home') })

export function useHome() {
  const lang = useLang()
  return useQuery({ ...homeQuery(lang), placeholderData: keepAcrossLanguages<Home>(['home', lang]) })
}

export function useFacets() {
  const lang = useLang()
  return useQuery({
    queryKey: ['facets', lang],
    queryFn: () => get<Facets>('/catalog/facets'),
    staleTime: 5 * 60_000,
    placeholderData: keepAcrossLanguages<Facets>(['facets', lang]),
  })
}

export function useProducts(filters: ProductFilters) {
  const lang = useLang()
  return useInfiniteQuery({
    queryKey: ['products', lang, filters],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      get<Page<ProductCard>>('/catalog/products', {
        params: { ...filters, page: pageParam, pageSize: PAGE_SIZE },
        // color=BLACK&color=WHITE (paramètres répétés, attendus par Spring)
        paramsSerializer: { indexes: null },
      }),
    getNextPageParam: (last) =>
      last.page.number + 1 < last.page.totalPages ? last.page.number + 1 : undefined,
    placeholderData: keepPreviousData,
  })
}

export function useProduct(slug: string | undefined) {
  const lang = useLang()
  return useQuery({
    queryKey: ['product', lang, slug],
    queryFn: () => get<ProductDetail>(`/catalog/products/${slug}`),
    enabled: Boolean(slug),
    placeholderData: keepAcrossLanguages<ProductDetail>(['product', lang, slug]),
  })
}
