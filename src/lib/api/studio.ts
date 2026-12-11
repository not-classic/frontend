import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { keepAcrossLanguages, useLang } from '@/i18n/live'
import { get, post } from './client'
import type { Money } from './types'

// ---------- Types (miroir de /api/v1/studio, /designs, /customizations) ----------

export type Mannequin = 'MALE' | 'FEMALE'
export type View = 'FRONT' | 'BACK'

export interface Mockup {
  mannequin: Mannequin
  view: View
  baseLayerUrl: string
  shadowLayerUrl?: string
  maskUrl?: string
  widthPx: number
  heightPx: number
}

export interface Zone {
  id: number
  code: string
  name: string
  view: View
  x: number
  y: number
  width: number
  height: number
  extraPrice: Money
}

export interface StudioColor {
  id: number
  code: string
  name: string
  hex: string
}

export interface GarmentTypeSummary {
  id: number
  code: string
  name: string
  basePrice: Money
  preview: Mockup
  previewColorHex?: string
}

export interface StudioConfig {
  id: number
  code: string
  name: string
  basePrice: Money
  colors: StudioColor[]
  sizes: { id: number; label: string }[]
  mockups: Mockup[]
  zones: Zone[]
  sizeGuide?: { measurements: Record<string, unknown>; note?: string }
  /** Modèle 3D importé (absent : modèle procédural de démonstration). */
  model3d?: {
    modelUrl: string
    fabricMaterial?: string
    decal: { front: { position: number[]; scale: number[] }; back: { position: number[]; scale: number[] } }
    cameraDistance: number
  }
}

export interface Design {
  id: number
  name: string
  fileUrl: string
  thumbnailUrl: string
  tags: string[]
  premium: boolean
  extraPrice: Money
  widthPx?: number
  heightPx?: number
  zoneIds: number[]
}

/** Placement dans le repère de la zone (1 × 1, centre en 0) — voir studio/geometry.ts. */
export interface Placement {
  designId: number
  zoneCode: string
  scale: number
  offsetX: number
  offsetY: number
  rotation: number
}

export interface Quote {
  base: Money
  lines: { zoneCode: string; zoneExtra: Money; designId: number; designExtra: Money }[]
  total: Money
}

export interface Customization {
  id: string
  shareToken?: string
  garmentTypeId: number
  garmentTypeCode: string
  garmentTypeName: string
  colorId: number
  colorName?: string
  sizeId?: number
  sizeLabel?: string
  mannequin: Mannequin
  placements: Placement[]
  previewFrontUrl?: string
  previewBackUrl?: string
  price: Money
  saved: boolean
  locked: boolean
}

export interface QuoteRequest {
  garmentTypeId: number
  colorId: number
  mannequin: Mannequin
  placements: Placement[]
}

export interface CustomizationRequest extends QuoteRequest {
  sizeId?: number
  previewFront: string
  previewBack: string
  save: boolean
}

// ---------- Hooks et appels ----------

export function useStudioGarmentTypes() {
  const lang = useLang()
  return useQuery({
    queryKey: ['studio', 'garment-types', lang],
    queryFn: () => get<GarmentTypeSummary[]>('/studio/garment-types'),
    placeholderData: keepAcrossLanguages<GarmentTypeSummary[]>(['studio', 'garment-types', lang]),
  })
}

export function useStudioConfig(garmentTypeId: number | undefined) {
  const lang = useLang()
  return useQuery({
    queryKey: ['studio', 'config', lang, garmentTypeId],
    queryFn: () => get<StudioConfig>(`/studio/garment-types/${garmentTypeId}/config`),
    enabled: garmentTypeId !== undefined,
    // Le mannequin reste à l'écran pendant qu'on charge un autre vêtement (ou une autre langue)
    placeholderData: keepPreviousData,
  })
}

export function useDesigns() {
  const lang = useLang()
  return useQuery({
    queryKey: ['studio', 'designs', lang],
    queryFn: () => get<Design[]>('/designs'),
    staleTime: 5 * 60_000,
    placeholderData: keepAcrossLanguages<Design[]>(['studio', 'designs', lang]),
  })
}

export function useSharedCustomization(token: string | null) {
  const lang = useLang()
  return useQuery({
    queryKey: ['studio', 'shared', lang, token],
    queryFn: () => get<Customization>(`/customizations/${token}`),
    enabled: Boolean(token),
    staleTime: Infinity,
    placeholderData: keepAcrossLanguages<Customization>(['studio', 'shared', lang, token]),
  })
}

export const studioApi = {
  quote: (body: QuoteRequest) => post<Quote>('/studio/quote', body),
  create: (body: CustomizationRequest) => post<Customization>('/customizations', body, { timeout: 60_000 }),
}
