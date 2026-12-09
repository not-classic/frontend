import { create } from 'zustand'
import type { Mannequin, Placement, View } from '@/lib/api/studio'

/** Placement en cours d'édition, indexé par code de zone (une zone = un design, RG-03). */
export type EditablePlacement = Omit<Placement, 'zoneCode'>

interface StudioState {
  garmentTypeId?: number
  mannequin: Mannequin
  colorId?: number
  sizeId?: number
  view: View
  /** Rendu 2D (édition précise) ou 3D (rotation) ; conservé quand on change de vêtement. */
  mode: '2d' | '3d'
  zoom: number
  placements: Record<string, EditablePlacement>
  selectedZone?: string
  activeTag?: string

  selectGarment: (id: number) => void
  setMannequin: (m: Mannequin) => void
  setColor: (id: number) => void
  setSize: (id: number | undefined) => void
  setView: (v: View) => void
  setMode: (m: '2d' | '3d') => void
  setZoom: (z: number) => void
  selectZone: (code: string | undefined) => void
  setTag: (tag: string | undefined) => void
  place: (zoneCode: string, placement: EditablePlacement) => void
  update: (zoneCode: string, patch: Partial<EditablePlacement>) => void
  remove: (zoneCode: string) => void
  restore: (state: Pick<StudioState, 'garmentTypeId' | 'mannequin' | 'colorId' | 'sizeId' | 'placements'>) => void
}

export const ZOOM_MIN = 1
export const ZOOM_MAX = 2.5

export const useStudioStore = create<StudioState>()((set) => ({
  mannequin: 'MALE',
  view: 'FRONT',
  mode: '2d',
  zoom: 1,
  placements: {},

  // Changer de vêtement repart d'une toile vierge : zones et couleurs diffèrent d'un type à l'autre
  selectGarment: (id) =>
    set((s) => (s.garmentTypeId === id ? s : { garmentTypeId: id, colorId: undefined, sizeId: undefined, placements: {}, selectedZone: undefined, view: 'FRONT', zoom: 1 })),
  setMannequin: (mannequin) => set({ mannequin }),
  setColor: (colorId) => set({ colorId }),
  setSize: (sizeId) => set({ sizeId }),
  setView: (view) => set((s) => ({ view, selectedZone: s.view === view ? s.selectedZone : undefined })),
  setMode: (mode) => set({ mode }),
  setZoom: (zoom) => set({ zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(zoom * 4) / 4)) }),
  selectZone: (selectedZone) => set({ selectedZone }),
  setTag: (activeTag) => set({ activeTag }),
  place: (zoneCode, placement) => set((s) => ({ placements: { ...s.placements, [zoneCode]: placement }, selectedZone: zoneCode })),
  update: (zoneCode, patch) =>
    set((s) => {
      const current = s.placements[zoneCode]
      return current ? { placements: { ...s.placements, [zoneCode]: { ...current, ...patch } } } : s
    }),
  remove: (zoneCode) =>
    set((s) => {
      const next = { ...s.placements }
      delete next[zoneCode]
      return { placements: next }
    }),
  restore: (state) => set({ ...state, view: 'FRONT', zoom: 1, selectedZone: undefined }),
}))
