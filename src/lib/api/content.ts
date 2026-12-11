import { useQuery } from '@tanstack/react-query'
import { keepAcrossLanguages, useLang } from '@/i18n/live'
import { get } from './client'

/** Réglages publics du site (Back-office > Paramètres). */
export function usePublicSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: () => get<Record<string, string>>('/content/settings'), staleTime: 5 * 60_000 })
}

export interface ContactDetails {
  name: string
  phone: string
  city: string
  country: string
  areas: string[]
  email?: string
  instagram?: string
  tiktok?: string
}

/** Coordonnées de repli : la page CONTACT reste utile même si l'API ne répond pas. */
const DEFAULT_CONTACT: ContactDetails = {
  name: 'Malick Zan',
  phone: '+226 64 28 72 23',
  city: 'Ouagadougou',
  country: 'BF',
  areas: ['Ouaga 2000', 'Zone 1'],
}

export function useContactDetails(): ContactDetails {
  const { data } = usePublicSettings()
  if (!data) return DEFAULT_CONTACT
  const areas = data['contact.areas']?.split(',').map((a) => a.trim()).filter(Boolean)
  return {
    name: data['contact.name'] || DEFAULT_CONTACT.name,
    phone: data['contact.phone'] || DEFAULT_CONTACT.phone,
    city: data['contact.city'] || DEFAULT_CONTACT.city,
    country: data['contact.country'] || DEFAULT_CONTACT.country,
    areas: areas?.length ? areas : DEFAULT_CONTACT.areas,
    instagram: data['social.instagram.url'] || undefined,
    tiktok: data['social.tiktok.url'] || undefined,
  }
}

export interface MindsetBlock {
  id: number
  type: string
  title?: string
  body?: string
  mediaUrl?: string
  attribution?: string
}

export interface Mindset {
  blocks: MindsetBlock[]
  testimonials: { id: number; authorName: string; authorCity?: string; quote: string; photoUrl?: string }[]
}

export function useMindset() {
  const lang = useLang()
  return useQuery({
    queryKey: ['mindset', lang],
    queryFn: () => get<Mindset>('/content/mindset'),
    placeholderData: keepAcrossLanguages<Mindset>(['mindset', lang]),
  })
}
