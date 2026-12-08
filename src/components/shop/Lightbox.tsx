import { useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/ui/Modal'
import type { Media } from '@/lib/api/catalog'

interface Props {
  images: Media[]
  index: number | null
  onIndexChange: (index: number | null) => void
  productName: string
}

/** Galerie plein écran avec zoom ×2.5 (EF-09) : clic pour zoomer, la vue suit le pointeur. */
export function Lightbox({ images, index, onIndexChange, productName }: Props) {
  const { t } = useTranslation()
  const [zoomed, setZoomed] = useState(false)
  const [origin, setOrigin] = useState('50% 50%')
  const current = index === null ? undefined : images[index]

  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setOrigin(`${((e.clientX - rect.left) / rect.width) * 100}% ${((e.clientY - rect.top) / rect.height) * 100}%`)
  }
  const go = (delta: number) => {
    if (index === null) return
    setZoomed(false)
    onIndexChange((index + delta + images.length) % images.length)
  }
  const close = () => {
    setZoomed(false)
    onIndexChange(null)
  }

  return (
    <Modal open={current !== undefined} onClose={close} title={`${productName} — ${t('product.gallery')}`} variant="full">
      {current && (
        <div className="flex h-full items-center justify-center overflow-hidden">
          <button
            type="button"
            aria-label={zoomed ? t('product.zoomOut') : t('product.zoomIn')}
            onClick={() => setZoomed((z) => !z)}
            onPointerMove={move}
            className={`h-full w-full overflow-hidden ${zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
          >
            <img
              src={current.url}
              alt={current.alt ?? productName}
              className="h-full w-full object-contain transition-transform duration-500 ease-out"
              style={{ transform: zoomed ? 'scale(2.5)' : 'scale(1)', transformOrigin: origin }}
            />
          </button>
          {images.length > 1 && (
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between p-5">
              <button type="button" className="label hover:text-signal" onClick={() => go(-1)} aria-label={t('product.previous')}>
                ←
              </button>
              <span className="label text-mute">
                {(index ?? 0) + 1} / {images.length}
              </span>
              <button type="button" className="label hover:text-signal" onClick={() => go(1)} aria-label={t('product.next')}>
                →
              </button>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
