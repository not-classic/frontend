import type { Mannequin, View, Zone } from '@/lib/api/studio'

/**
 * Mannequins et vêtements 3D (public/models, générés par scripts/mannequin/ — voir public/models/CREDITS.md).
 * Unités : mètres, Y en haut, le visage regarde vers +Z. Corps et vêtements sont des fichiers séparés : changer de
 * pièce ne retélécharge pas le mannequin.
 */
const DEFAULT_GARMENT = 'TSHIRT'
const GARMENTS: Record<string, string> = { TSHIRT: 'tshirt', POLO: 'polo', HOODIE: 'hoodie' }

export interface Frame {
  /** Bord gauche et bord haut du cadre des mockups 2D, dans le repère du mannequin. */
  x: number
  top: number
  width: number
  height: number
  ground: number
}

/**
 * Cadre des mockups 2D replacé dans l'espace du mannequin : les calques 2D sont des rendus de CES modèles, donc un
 * design tombe exactement au même endroit à plat et en 3D.
 */
export const FRAMES: Record<Mannequin, Frame> = {
  MALE: { x: -0.4892, top: 1.0217, width: 0.9785, height: 1.1742, ground: -0.8252 },
  FEMALE: { x: -0.4443, top: 0.8798, width: 0.8886, height: 1.0664, ground: -0.8179 },
}

const suffix = (m: Mannequin) => (m === 'MALE' ? 'm' : 'f')
export const bodyUrl = (m: Mannequin) => `/models/mannequin-${suffix(m)}.glb`
export const garmentUrl = (code: string, m: Mannequin) => `/models/${GARMENTS[code] ?? GARMENTS[DEFAULT_GARMENT]}-${suffix(m)}.glb`

/** Arguments de useGLTF : décodeur meshopt embarqué dans le bundle ; pas de Draco (son décodeur viendrait d'un CDN tiers). */
export const gltfArgs = (url: string) => [url, false, true] as const

/** Point du vêtement (repère du mannequin) → position relative dans le cadre 2D de la vue (0..1). */
export function toFrame(frame: Frame, view: View, point: { x: number; y: number }): { u: number; v: number } {
  const u = (point.x - frame.x) / frame.width
  return { u: view === 'FRONT' ? u : 1 - u, v: (frame.top - point.y) / frame.height }
}

export function zoneAt(zones: Zone[], view: View, u: number, v: number): Zone | undefined {
  return zones
    .filter((z) => z.view === view && u >= z.x && u <= z.x + z.width && v >= z.y && v <= z.y + z.height)
    .sort((a, b) => a.width * a.height - b.width * b.height)[0]
}
