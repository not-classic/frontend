import type Konva from 'konva'
import { useEffect, useRef } from 'react'
import type { Design, Mockup, StudioConfig } from '@/lib/api/studio'
import { StudioScene } from './StudioScene'
import type { EditablePlacement } from './studioStore'

/** Largeur des impressions projetées sur le mannequin (repère du mockup conservé) : nettes même en gros plan. */
const TEXTURE_WIDTH = 1536

export interface Textures {
  front: HTMLCanvasElement
  back: HTMLCanvasElement
}

interface Props {
  config: StudioConfig
  front: Mockup
  back: Mockup
  placements: Record<string, EditablePlacement>
  designsById: Map<number, Design>
  images: Map<string, HTMLImageElement>
  /** Zone choisie : son contour est dessiné sur le vêtement. */
  selectedZone?: string
  onTextures: (textures: Textures) => void
}

/**
 * Rend hors écran les designs seuls (fond transparent) de la face et du dos, dans le repère du mockup, et les transmet
 * à la vue 3D à chaque modification, au rythme de l'affichage (un design glissé suit le doigt).
 */
export function DesignTextures({ config, front, back, placements, designsById, images, selectedZone, onTextures }: Props) {
  const frontRef = useRef<Konva.Stage>(null)
  const backRef = useRef<Konva.Stage>(null)
  const onTexturesRef = useRef(onTextures)
  useEffect(() => {
    onTexturesRef.current = onTextures
  }, [onTextures])

  useEffect(() => {
    // Deux images : react-konva a fini de dessiner
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        const f = frontRef.current?.toCanvas({ pixelRatio: 1 })
        const b = backRef.current?.toCanvas({ pixelRatio: 1 })
        if (f && b) onTexturesRef.current({ front: f, back: b })
      })
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [placements, images, front, back, selectedZone])

  const common = { config, colorHex: '#000000', placements, designsById, images, width: TEXTURE_WIDTH, designsOnly: true, selectedZone }
  return (
    <div aria-hidden className="pointer-events-none fixed -left-[10000px] top-0">
      <StudioScene ref={frontRef} {...common} mockup={front} view="FRONT" />
      <StudioScene ref={backRef} {...common} mockup={back} view="BACK" />
    </div>
  )
}
