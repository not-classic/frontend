import type { GarmentTypeSummary } from '@/lib/api/studio'
import { fabricFill, STUDIO_BACKDROP } from './constants'

/** Vignette composée en CSS (pas de Konva) : mannequin + couleur découpée par le masque + ombres en multiply. */
export function GarmentThumb({ type }: { type: GarmentTypeSummary }) {
  const { preview } = type
  const layer = 'absolute inset-0 h-full w-full'
  return (
    <span className="relative block aspect-[5/6] w-full overflow-hidden" style={{ backgroundColor: STUDIO_BACKDROP }}>
      <img src={preview.baseLayerUrl} alt="" className={layer} loading="lazy" />
      {preview.maskUrl && (
        <span
          className={layer}
          style={{
            backgroundColor: fabricFill(type.previewColorHex ?? '#111111'),
            maskImage: `url(${preview.maskUrl})`,
            WebkitMaskImage: `url(${preview.maskUrl})`,
            maskSize: '100% 100%',
            WebkitMaskSize: '100% 100%',
          }}
        />
      )}
      {preview.shadowLayerUrl && <img src={preview.shadowLayerUrl} alt="" className={`${layer} mix-blend-multiply`} loading="lazy" />}
    </span>
  )
}
