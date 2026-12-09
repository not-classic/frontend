import type Konva from 'konva'
import { useEffect, useRef } from 'react'
import type { Design, Mockup, StudioConfig } from '@/lib/api/studio'
import { StudioScene } from './StudioScene'
import type { EditablePlacement } from './studioStore'

/** Résolution des textures projetées sur le modèle 3D (repère du mockup conservé). */
const TEXTURE_WIDTH = 800

export interface Textures {
  front: string
  back: string
}

interface Props {
  config: StudioConfig
  front: Mockup
  back: Mockup
  placements: Record<string, EditablePlacement>
  designsById: Map<number, Design>
  images: Map<string, HTMLImageElement>
  onTextures: (textures: Textures) => void
}

/**
 * Rend hors écran les designs seuls (fond transparent) de la face et du dos, dans le repère du mockup,
 * et les exporte en textures pour la vue 3D. Réexporte à chaque modification (anti-rebond 150 ms).
 */
export function DesignTextures({ config, front, back, placements, designsById, images, onTextures }: Props) {
  const frontRef = useRef<Konva.Stage>(null)
  const backRef = useRef<Konva.Stage>(null)
  const onTexturesRef = useRef(onTextures)
  useEffect(() => {
    onTexturesRef.current = onTextures
  }, [onTextures])

  useEffect(() => {
    const t = window.setTimeout(() => {
      const f = frontRef.current?.toDataURL({ mimeType: 'image/png', pixelRatio: 1 })
      const b = backRef.current?.toDataURL({ mimeType: 'image/png', pixelRatio: 1 })
      if (f && b) onTexturesRef.current({ front: f, back: b })
    }, 150)
    return () => window.clearTimeout(t)
  }, [placements, images, front, back])

  const common = { config, colorHex: '#000000', placements, designsById, images, width: TEXTURE_WIDTH, designsOnly: true }
  return (
    <div aria-hidden className="pointer-events-none fixed -left-[10000px] top-0">
      <StudioScene ref={frontRef} {...common} mockup={front} view="FRONT" />
      <StudioScene ref={backRef} {...common} mockup={back} view="BACK" />
    </div>
  )
}
