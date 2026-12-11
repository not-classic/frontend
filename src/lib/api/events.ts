import { useQuery } from '@tanstack/react-query'
import { keepAcrossLanguages, useLang } from '@/i18n/live'
import { api, get } from './client'
import type { I18nText } from './admin'
import type { Money } from './types'

// ---------- Public (/api/v1/events) ----------

export interface EventSummary {
  id: number
  slug: string
  title: string
  subtitle?: string
  venueName: string
  city: string
  startsAt: string
  endsAt?: string
  coverImageUrl?: string
  status: 'PUBLISHED' | 'CANCELLED'
  past: boolean
  featured: boolean
  fromPrice?: Money
  soldOut: boolean
  onSale: boolean
}

export interface IncludedOption {
  variantId: number
  colorName: string
  sizeLabel: string
  available: boolean
}

export interface IncludedProduct {
  id: number
  slug: string
  name: string
  imageUrl?: string
  options: IncludedOption[]
}

export interface TicketTier {
  id: number
  name: string
  description?: string
  price: Money
  onSale: boolean
  soldOut: boolean
  /** Présent seulement quand il reste peu de places. */
  remaining?: number
  maxPerOrder: number
  salesStart?: string
  salesEnd?: string
  includedProduct?: IncludedProduct
}

export interface EventDetail extends Omit<EventSummary, 'featured' | 'fromPrice' | 'soldOut' | 'onSale'> {
  description?: string
  address?: string
  countryCode: string
  tiers: TicketTier[]
}

export function useEvents() {
  const lang = useLang()
  return useQuery({
    queryKey: ['events', lang],
    queryFn: () => get<EventSummary[]>('/events'),
    placeholderData: keepAcrossLanguages<EventSummary[]>(['events', lang]),
  })
}

export function useEvent(slug: string | undefined) {
  const lang = useLang()
  return useQuery({
    queryKey: ['event', lang, slug],
    queryFn: () => get<EventDetail>(`/events/${slug}`),
    enabled: Boolean(slug),
    placeholderData: keepAcrossLanguages<EventDetail>(['event', lang, slug]),
  })
}

/** « samedi 2 janvier · 21:00 » dans la langue du site, à l'heure de Ouagadougou (UTC). */
export function formatEventDate(iso: string, lang: string, withTime = true): string {
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    timeZone: 'Africa/Ouagadougou',
  }).format(new Date(iso))
}

// ---------- Back-office (/api/v1/admin/events) ----------

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED'

export interface AdminTier {
  id: number
  name: I18nText
  description?: I18nText
  price: Money
  quantity: number
  soldQuantity: number
  reservedQuantity: number
  remaining: number
  maxPerOrder: number
  salesStart?: string
  salesEnd?: string
  includedProductId?: number
  position: number
  active: boolean
}

export interface AdminEvent {
  id: number
  slug: string
  title: I18nText
  subtitle?: I18nText
  description?: I18nText
  venueName: string
  address?: string
  city: string
  countryCode: string
  startsAt: string
  endsAt?: string
  coverImageUrl?: string
  status: EventStatus
  featured: boolean
  ticketsSold: number
  capacity: number
  tiers: AdminTier[]
  updatedAt: string
}

export interface EventPayload {
  slug?: string
  title: I18nText
  subtitle?: I18nText
  description?: I18nText
  venueName: string
  address?: string
  city: string
  countryCode?: string
  startsAt: string
  endsAt?: string
  coverImageUrl?: string
  status: EventStatus
  featured: boolean
}

export interface TierPayload {
  name: I18nText
  description?: I18nText
  price: number
  quantity: number
  maxPerOrder?: number
  salesStart?: string
  salesEnd?: string
  includedProductId?: number
  position?: number
  active?: boolean
}

const data = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data)

export const eventsAdminApi = {
  list: () => data(api.get<AdminEvent[]>('/admin/events')),
  get: (id: number) => data(api.get<AdminEvent>(`/admin/events/${id}`)),
  create: (body: EventPayload) => data(api.post<AdminEvent>('/admin/events', body)),
  update: (id: number, body: EventPayload) => data(api.put<AdminEvent>(`/admin/events/${id}`, body)),
  remove: (id: number) => api.delete(`/admin/events/${id}`),
  addTier: (id: number, body: TierPayload) => data(api.post<AdminEvent>(`/admin/events/${id}/tiers`, body)),
  updateTier: (id: number, tierId: number, body: TierPayload) =>
    data(api.put<AdminEvent>(`/admin/events/${id}/tiers/${tierId}`, body)),
  removeTier: (id: number, tierId: number) => data(api.delete<AdminEvent>(`/admin/events/${id}/tiers/${tierId}`)),
}
