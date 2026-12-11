import type Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { forwardRef, useMemo } from 'react'
import { Group, Image as KImage, Layer, Rect, Stage } from 'react-konva'
import type { Design, Mockup, StudioConfig, View, Zone } from '@/lib/api/studio'
import { clampPlacement, containedSize, designAspect, zoneAspect } from './geometry'
import type { EditablePlacement } from './studioStore'

import { fabricFill, STUDIO_BACKDROP } from './constants'

export { STUDIO_BACKDROP }

export interface SceneProps {
  config: StudioConfig
  mockup: Mockup
  view: View
  colorHex: string
  placements: Record<string, EditablePlacement>
  designsById: Map<number, Design>
  images: Map<string, HTMLImageElement>
  /** Largeur d'affichage en pixels (la hauteur suit les proportions du mockup). */
  width: number
  zoom?: number
  pan?: { x: number; y: number }
  interactive?: boolean
  /** Designs seuls sur fond transparent (texture projetée sur le modèle 3D). */
  designsOnly?: boolean
  selectedZone?: string
  onSelectZone?: (code: string) => void
  onMove?: (zoneCode: string, offsetX: number, offsetY: number) => void
  onPan?: (pan: { x: number; y: number }) => void
}

/**
 * Rendu d'une vue du vêtement (EF-19, EF-22). Les coordonnées internes sont celles du mockup (pixels source) ;
 * le Stage est mis à l'échelle pour l'affichage, ce qui rend l'export indépendant de la taille d'écran.
 */
export const StudioScene = forwardRef<Konva.Stage, SceneProps>(function StudioScene(props, ref) {
  const { config, mockup, view, colorHex, placements, designsById, images, width, zoom = 1, pan, interactive = false, designsOnly = false } = props
  const W = mockup.widthPx
  const H = mockup.heightPx
  const fit = width / W
  const scale = fit * zoom
  const height = Math.round(H * fit)
  const zones = useMemo(() => config.zones.filter((z) => z.view === view), [config.zones, view])

  const base = images.get(mockup.baseLayerUrl)
  const mask = mockup.maskUrl ? images.get(mockup.maskUrl) : undefined
  const shadow = mockup.shadowLayerUrl ? images.get(mockup.shadowLayerUrl) : undefined
  // Zoom centré par défaut ; déplaçable ensuite à la souris / au doigt
  const position = pan ?? { x: (width - W * scale) / 2, y: (height - H * scale) / 2 }

  return (
    <Stage
      ref={ref}
      width={width}
      height={height}
      scaleX={scale}
      scaleY={scale}
      x={position.x}
      y={position.y}
      draggable={interactive && zoom > 1}
      onDragEnd={(e: KonvaEventObject<DragEvent>) => {
        if (e.target === e.target.getStage()) props.onPan?.({ x: e.target.x(), y: e.target.y() })
      }}
    >
      {!designsOnly && (
        <Layer listening={false}>
          <Rect width={W} height={H} fill={STUDIO_BACKDROP} />
          {base && <KImage image={base} width={W} height={H} />}
        </Layer>
      )}

      <Layer>
        {mask && !designsOnly && <Rect width={W} height={H} fill={fabricFill(colorHex)} listening={false} />}
        {interactive &&
          zones.map((z) => (
            // Cible de clic transparente sous les designs
            <Rect
              key={`hit-${z.code}`}
              x={z.x * W}
              y={z.y * H}
              width={z.width * W}
              height={z.height * H}
              fill="rgba(0,0,0,0)"
              onClick={() => props.onSelectZone?.(z.code)}
              onTap={() => props.onSelectZone?.(z.code)}
            />
          ))}
        {zones.map((z) => {
          const p = placements[z.code]
          const design = p ? designsById.get(p.designId) : undefined
          const img = design ? images.get(design.fileUrl) : undefined
          if (!p || !design || !img) return null
          return (
            <PlacedDesign
              key={z.code}
              zone={z}
              mockupW={W}
              mockupH={H}
              placement={p}
              design={design}
              image={img}
              interactive={interactive}
              onSelect={() => props.onSelectZone?.(z.code)}
              onMove={(ox, oy) => props.onMove?.(z.code, ox, oy)}
            />
          )
        })}
        {mask && !designsOnly && <KImage image={mask} width={W} height={H} globalCompositeOperation="destination-in" listening={false} />}
        {shadow && !designsOnly && <KImage image={shadow} width={W} height={H} globalCompositeOperation="multiply" listening={false} />}
      </Layer>

      {(interactive || designsOnly) && (
        <Layer listening={false}>
          {zones.map((z) => {
            const selected = z.code === props.selectedZone
            // Sur le mannequin 3D, seule la zone choisie est dessinée
            if (designsOnly && !selected) return null
            return (
              <Rect
                key={`outline-${z.code}`}
                x={z.x * W}
                y={z.y * H}
                width={z.width * W}
                height={z.height * H}
                stroke={selected ? '#E30613' : 'rgba(17,17,17,0.45)'}
                strokeWidth={(selected ? 3 : 1.5) / scale}
                dash={selected ? undefined : [8 / scale, 6 / scale]}
              />
            )
          })}
        </Layer>
      )}
    </Stage>
  )
})

interface PlacedDesignProps {
  zone: Zone
  mockupW: number
  mockupH: number
  placement: EditablePlacement
  design: Design
  image: HTMLImageElement
  interactive: boolean
  onSelect: () => void
  onMove: (offsetX: number, offsetY: number) => void
}

/** Design posé dans sa zone, découpé par la zone, déplaçable sans jamais en sortir (RG-03). */
function PlacedDesign({ zone, mockupW, mockupH, placement, design, image, interactive, onSelect, onMove }: PlacedDesignProps) {
  const zx = zone.x * mockupW
  const zy = zone.y * mockupH
  const zw = zone.width * mockupW
  const zh = zone.height * mockupH
  const dAspect = designAspect(design)
  const zAspect = zoneAspect(zone, mockupW, mockupH)
  const { w, h } = containedSize(dAspect, zAspect, placement.scale)
  const toOffsets = (x: number, y: number) => ({ offsetX: (x - (zx + zw / 2)) / zw, offsetY: (y - (zy + zh / 2)) / zh })

  return (
    <Group clipX={zx} clipY={zy} clipWidth={zw} clipHeight={zh}>
      <KImage
        image={image}
        width={w * zw}
        height={h * zh}
        offsetX={(w * zw) / 2}
        offsetY={(h * zh) / 2}
        x={zx + zw / 2 + placement.offsetX * zw}
        y={zy + zh / 2 + placement.offsetY * zh}
        rotation={placement.rotation}
        draggable={interactive}
        listening={interactive}
        onMouseDown={onSelect}
        onTouchStart={onSelect}
        onDragMove={(e: KonvaEventObject<DragEvent>) => {
          // Contrainte en direct : le design reste entièrement dans la zone pendant le glisser
          const node = e.target
          const clamped = clampPlacement(dAspect, zAspect, { ...placement, ...toOffsets(node.x(), node.y()) })
          node.x(zx + zw / 2 + clamped.offsetX * zw)
          node.y(zy + zh / 2 + clamped.offsetY * zh)
        }}
        onDragEnd={(e: KonvaEventObject<DragEvent>) => {
          const o = toOffsets(e.target.x(), e.target.y())
          const clamped = clampPlacement(dAspect, zAspect, { ...placement, ...o })
          onMove(clamped.offsetX, clamped.offsetY)
        }}
        onMouseEnter={(e: KonvaEventObject<MouseEvent>) => {
          const c = e.target.getStage()?.container()
          if (c && interactive) c.style.cursor = 'grab'
        }}
        onMouseLeave={(e: KonvaEventObject<MouseEvent>) => {
          const c = e.target.getStage()?.container()
          if (c) c.style.cursor = ''
        }}
      />
    </Group>
  )
}
