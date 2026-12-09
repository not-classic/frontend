/**
 * Géométrie du placement — MIROIR EXACT de BACKEND/.../studio/domain/PlacementBounds.java (RG-03).
 * Le serveur revalide tout : si ces deux fichiers divergent, des créations valides côté navigateur seront refusées.
 *
 * Repère relatif à la zone : 1 × 1, centre en (0, 0). À l'échelle 1 le design est « contenu » dans la zone
 * (proportions conservées) ; scale ∈ ]0, 1] ; offsetX/offsetY en fraction de zone ; rotation en degrés.
 */
import type { Placement, Zone } from '@/lib/api/studio'

const EPSILON = 1e-6
export const MIN_SCALE = 0.05

/** Taille relative du design « contenu » à l'échelle donnée (sans rotation). */
export function containedSize(designAspect: number, zoneAspect: number, scale: number): { w: number; h: number } {
  const w = designAspect >= zoneAspect ? 1 : designAspect / zoneAspect
  const h = designAspect >= zoneAspect ? zoneAspect / designAspect : 1
  return { w: w * scale, h: h * scale }
}

/** Demi-dimensions relatives de la boîte englobante du design tourné. */
export function halfExtents(designAspect: number, zoneAspect: number, scale: number, rotationDeg: number): [number, number] {
  const { w, h } = containedSize(designAspect, zoneAspect, scale)
  const rad = (rotationDeg * Math.PI) / 180
  const cos = Math.abs(Math.cos(rad))
  const sin = Math.abs(Math.sin(rad))
  return [(w * cos + (h * sin) / zoneAspect) / 2, (w * zoneAspect * sin + h * cos) / 2]
}

export function fitsInZone(designAspect: number, zoneAspect: number, p: Pick<Placement, 'scale' | 'offsetX' | 'offsetY' | 'rotation'>): boolean {
  if (!(p.scale > 0 && p.scale <= 1)) return false
  const [hx, hy] = halfExtents(designAspect, zoneAspect, p.scale, p.rotation)
  return Math.abs(p.offsetX) + hx <= 0.5 + EPSILON && Math.abs(p.offsetY) + hy <= 0.5 + EPSILON
}

/**
 * Ramène un placement dans la zone : réduit l'échelle si le design tourné ne rentre même pas centré,
 * puis borne le décalage. Toujours appelé avant d'enregistrer un changement (glisser, échelle, rotation).
 */
export function clampPlacement<T extends Pick<Placement, 'scale' | 'offsetX' | 'offsetY' | 'rotation'>>(
  designAspect: number,
  zoneAspect: number,
  p: T,
): T {
  let scale = Math.min(1, Math.max(MIN_SCALE, p.scale))
  const [hx1, hy1] = halfExtents(designAspect, zoneAspect, 1, p.rotation)
  const maxScale = Math.min(1, 0.5 / Math.max(hx1, hy1))
  scale = Math.min(scale, maxScale)
  const [hx, hy] = halfExtents(designAspect, zoneAspect, scale, p.rotation)
  // Troncature vers zéro (jamais d'arrondi supérieur) : la valeur envoyée reste dans la limite validée par le serveur
  const trunc = (v: number) => Math.trunc(v * 10_000) / 10_000
  const limitX = Math.max(0, 0.5 - hx)
  const limitY = Math.max(0, 0.5 - hy)
  return {
    ...p,
    scale: Math.max(MIN_SCALE, trunc(scale)),
    offsetX: trunc(Math.max(-limitX, Math.min(limitX, p.offsetX))),
    offsetY: trunc(Math.max(-limitY, Math.min(limitY, p.offsetY))),
  }
}

/** Rapport largeur / hauteur de la zone en pixels du mockup. */
export function zoneAspect(zone: Zone, mockupWidth: number, mockupHeight: number): number {
  return (zone.width * mockupWidth) / (zone.height * mockupHeight)
}

export function designAspect(design: { widthPx?: number; heightPx?: number }): number {
  return design.widthPx && design.heightPx ? design.widthPx / design.heightPx : 1
}
