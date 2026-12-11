/** Fond « studio photo » du canvas : clair pour que toutes les couleurs (dont le noir) restent lisibles. */
export const STUDIO_BACKDROP = '#d6d5d1'

/** Les ombres 2D ne font qu'assombrir : un noir pur y perdrait ses plis, on le remonte légèrement (comme en photo). */
export function fabricFill(hex: string): string {
  const value = parseInt(hex.slice(1), 16)
  const light = Math.max((value >> 16) & 255, (value >> 8) & 255, value & 255)
  return light < 40 ? '#2f2f32' : hex
}
