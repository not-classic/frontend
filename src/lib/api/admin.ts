import { api, post } from './client'
import type { AuthResponse, Money, Page } from './types'

/** Texte traduisible tel que stocké : { fr: '...', en: '...' }. */
export type I18nText = { fr?: string; en?: string }

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED'
export type CollectionType = 'STANDARD' | 'LIMITED_EDITION' | 'SPECIAL'
export type MediaView = 'FRONT' | 'BACK' | 'DETAIL' | 'LIFESTYLE'

export interface Ref {
  id: number
  code: string
  name: I18nText
  hex?: string
}

export interface AdminCategory {
  id: number
  slug: string
  name: I18nText
  position: number
  active: boolean
}

export interface ReferenceData {
  categories: AdminCategory[]
  colors: Ref[]
  sizes: Ref[]
  garmentTypes: Ref[]
  collections: Ref[]
}

export interface AdminVariant {
  id: number
  sku: string
  colorId: number
  colorCode: string
  sizeId: number
  sizeLabel: string
  priceOverride?: number
  effectivePrice: Money
  stockQuantity: number
  reservedQuantity: number
  availableQuantity: number
  lowStockThreshold: number
  active: boolean
  stockLevel: 'IN_STOCK' | 'LOW_STOCK' | 'SOLD_OUT'
}

export interface AdminMedia {
  id: number
  url: string
  type: 'IMAGE' | 'VIDEO'
  view: MediaView
  position: number
  altText?: I18nText
  colorId?: number
  width?: number
  height?: number
}

export interface AdminProduct {
  id: number
  slug: string
  name: I18nText
  description?: I18nText
  composition?: string
  fabricDetails?: I18nText
  basePrice: Money
  status: ProductStatus
  exclusive: boolean
  categoryId: number
  garmentTypeId: number
  collectionIds: number[]
  variants: AdminVariant[]
  media: AdminMedia[]
  publishedAt?: string
  createdAt: string
  updatedAt: string
}

export interface AdminProductSummary {
  id: number
  slug: string
  name: I18nText
  status: ProductStatus
  basePrice: Money
  exclusive: boolean
  category: string
  variantCount: number
  totalStock: number
  thumbnailUrl?: string
  updatedAt: string
}

export interface ProductPayload {
  slug?: string
  name: I18nText
  description?: I18nText
  composition?: string
  fabricDetails?: I18nText
  basePrice: number
  currency: 'XOF' | 'EUR'
  exclusive: boolean
  categoryId: number
  garmentTypeId: number
  collectionIds: number[]
}

export interface VariantPayload {
  colorId: number
  sizeId: number
  sku?: string
  priceOverride?: number | null
  stockQuantity: number
  lowStockThreshold?: number
  active?: boolean
}

export interface MediaPayload {
  url: string
  type?: 'IMAGE' | 'VIDEO'
  view?: MediaView
  position?: number
  altText?: I18nText
  colorId?: number | null
  width?: number
  height?: number
}

export interface AdminCollection {
  id: number
  slug: string
  name: I18nText
  description?: I18nText
  type: CollectionType
  launchDate?: string
  endDate?: string
  featured: boolean
  coverMediaUrl?: string
  position: number
  active: boolean
  productIds: number[]
}

export type CollectionPayload = Omit<AdminCollection, 'id' | 'slug'> & { slug?: string }

export interface Upload {
  key: string
  url: string
  contentType: string
  size: number
  width?: number
  height?: number
}

export interface Setting {
  key: string
  value: string
  description?: string
  publicValue: boolean
}

const data = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data)

/** Supprime les traductions vides pour ne pas stocker {"en": ""}. */
export function cleanI18n(text: I18nText | undefined): I18nText | undefined {
  if (!text) return undefined
  const out: I18nText = {}
  if (text.fr?.trim()) out.fr = text.fr.trim()
  if (text.en?.trim()) out.en = text.en.trim()
  return out.fr || out.en ? out : undefined
}

export const adminApi = {
  login: (email: string, password: string) => post<AuthResponse>('/auth/login', { email, password }),
  logout: (refreshToken: string) => post<void>('/auth/logout', { refreshToken }),

  referenceData: () => data(api.get<ReferenceData>('/admin/catalog/reference-data')),

  products: {
    list: (params: { status?: ProductStatus; q?: string; page?: number }) =>
      data(api.get<Page<AdminProductSummary>>('/admin/products', { params: { ...params, size: 25 } })),
    get: (id: number) => data(api.get<AdminProduct>(`/admin/products/${id}`)),
    create: (body: ProductPayload) => data(api.post<AdminProduct>('/admin/products', body)),
    update: (id: number, body: ProductPayload) => data(api.put<AdminProduct>(`/admin/products/${id}`, body)),
    setStatus: (id: number, status: ProductStatus) =>
      data(api.patch<AdminProduct>(`/admin/products/${id}/status`, { status })),
    remove: (id: number) => api.delete(`/admin/products/${id}`),
    addVariant: (id: number, body: VariantPayload) =>
      data(api.post<AdminProduct>(`/admin/products/${id}/variants`, body)),
    updateVariant: (id: number, variantId: number, body: VariantPayload) =>
      data(api.put<AdminProduct>(`/admin/products/${id}/variants/${variantId}`, body)),
    removeVariant: (id: number, variantId: number) =>
      data(api.delete<AdminProduct>(`/admin/products/${id}/variants/${variantId}`)),
    addMedia: (id: number, body: MediaPayload) => data(api.post<AdminProduct>(`/admin/products/${id}/media`, body)),
    updateMedia: (id: number, mediaId: number, body: MediaPayload) =>
      data(api.put<AdminProduct>(`/admin/products/${id}/media/${mediaId}`, body)),
    removeMedia: (id: number, mediaId: number) =>
      data(api.delete<AdminProduct>(`/admin/products/${id}/media/${mediaId}`)),
  },

  upload: (file: File, folder: 'PRODUCTS' | 'COLLECTIONS' | 'CONTENT') => {
    const form = new FormData()
    form.append('file', file)
    return data(api.post<Upload>('/admin/media', form, { params: { folder }, timeout: 60_000 }))
  },

  categories: {
    list: () => data(api.get<AdminCategory[]>('/admin/categories')),
    create: (body: Omit<AdminCategory, 'id'>) => data(api.post<AdminCategory>('/admin/categories', body)),
    update: (id: number, body: Omit<AdminCategory, 'id'>) =>
      data(api.put<AdminCategory>(`/admin/categories/${id}`, body)),
    remove: (id: number) => api.delete(`/admin/categories/${id}`),
  },

  collections: {
    list: () => data(api.get<AdminCollection[]>('/admin/collections')),
    get: (id: number) => data(api.get<AdminCollection>(`/admin/collections/${id}`)),
    create: (body: CollectionPayload) => data(api.post<AdminCollection>('/admin/collections', body)),
    update: (id: number, body: CollectionPayload) =>
      data(api.put<AdminCollection>(`/admin/collections/${id}`, body)),
    remove: (id: number) => api.delete(`/admin/collections/${id}`),
  },

  settings: {
    list: () => data(api.get<Setting[]>('/admin/settings')),
    update: (key: string, value: string) =>
      data(api.put<Setting>(`/admin/settings/${encodeURIComponent(key)}`, { value })),
  },
}
