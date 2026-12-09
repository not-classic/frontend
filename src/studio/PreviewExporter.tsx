import type Konva from 'konva'
import { useEffect, useRef } from 'react'
import type { Mockup } from '@/lib/api/studio'
import { StudioScene, type SceneProps } from './StudioScene'

/** Largeur des aperçus exportés (PNG ~ 600 × 720) : assez net pour le panier et l'atelier, léger pour l'API. */
export const PREVIEW_WIDTH = 600

interface Props extends Omit<SceneProps, 'mockup' | 'view' | 'width' | 'interactive' | 'zoom' | 'pan'> {
  front: Mockup
  back: Mockup
  onDone: (previews: { front: string; back: string }) => void
  onError: (error: unknown) => void
}

/**
 * Rend face et dos hors écran (sans contours de zones ni zoom) puis exporte en PNG.
 * Monté à la demande au moment d'ajouter au panier ou de sauvegarder.
 */
export function PreviewExporter({ front, back, onDone, onError, ...scene }: Props) {
  const frontRef = useRef<Konva.Stage>(null)
  const backRef = useRef<Konva.Stage>(null)

  useEffect(() => {
    // Deux frames : react-konva a fini de dessiner les deux scènes
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        try {
          const f = frontRef.current?.toDataURL({ mimeType: 'image/png', pixelRatio: 1 })
          const b = backRef.current?.toDataURL({ mimeType: 'image/png', pixelRatio: 1 })
          if (!f || !b) throw new Error('Preview export failed')
          onDone({ front: f, back: b })
        } catch (e) {
          onError(e)
        }
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
    // Export unique au montage : le parent démonte le composant une fois terminé
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed -left-[10000px] top-0">
      <StudioScene ref={frontRef} {...scene} mockup={front} view="FRONT" width={PREVIEW_WIDTH} />
      <StudioScene ref={backRef} {...scene} mockup={back} view="BACK" width={PREVIEW_WIDTH} />
    </div>
  )
}
