import { useTranslation } from 'react-i18next'
import { Price } from '@/components/shop/Price'
import type { Design, GarmentTypeSummary, View, Zone } from '@/lib/api/studio'
import { STUDIO_BACKDROP } from './StudioScene'
import type { EditablePlacement } from './studioStore'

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
            backgroundColor: type.previewColorHex ?? '#111111',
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

export function GarmentPicker({ types, selectedId, onSelect }: { types: GarmentTypeSummary[]; selectedId?: number; onSelect: (id: number) => void }) {
  const { t } = useTranslation()
  return (
    <fieldset>
      <legend className="label mb-4">{t('studio.garment')}</legend>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {types.map((g) => (
          <button
            key={g.id}
            type="button"
            aria-pressed={g.id === selectedId}
            onClick={() => onSelect(g.id)}
            className={`w-28 shrink-0 border-2 p-1 text-left transition-colors md:w-36 ${g.id === selectedId ? 'border-signal' : 'border-transparent hover:border-ink-line'}`}
          >
            <GarmentThumb type={g} />
            <span className="mt-2 block px-1 text-sm font-semibold">{g.name}</span>
            <Price money={g.basePrice} className="block px-1 pb-1 text-xs text-mute" />
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { value: string; label: string; disabled?: boolean }[]
  onChange: (value: string) => void
}) {
  return (
    <fieldset>
      <legend className="label mb-3">{label}</legend>
      <div className="flex border border-ink-line">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={`label h-10 px-4 transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
              o.value === value ? 'bg-paper text-ink' : 'text-mute hover:text-paper'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function ZoneList({
  zones,
  view,
  placements,
  designsById,
  selectedZone,
  onSelect,
}: {
  zones: Zone[]
  view: View
  placements: Record<string, EditablePlacement>
  designsById: Map<number, Design>
  selectedZone?: string
  onSelect: (zone: Zone) => void
}) {
  const { t } = useTranslation()
  // Zones de la vue courante d'abord : ce sont celles visibles sur le canvas
  const sorted = [...zones].sort((a, b) => Number(a.view !== view) - Number(b.view !== view))
  return (
    <fieldset>
      <legend className="label mb-3">{t('studio.zones')}</legend>
      <p className="mb-3 text-xs text-mute">{t('studio.chooseZone')}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {sorted.map((z) => {
          const p = placements[z.code]
          const design = p ? designsById.get(p.designId) : undefined
          return (
            <button
              key={z.code}
              type="button"
              aria-pressed={z.code === selectedZone}
              onClick={() => onSelect(z)}
              className={`border px-3 py-2 text-left transition-colors ${
                z.code === selectedZone ? 'border-signal' : 'border-ink-line hover:border-mute'
              }`}
            >
              <span className="block text-sm font-semibold">{z.name}</span>
              <span className="block text-xs text-mute">
                {z.view === 'FRONT' ? t('studio.front') : t('studio.back')} · {design ? design.name : t('studio.zoneEmpty')}
              </span>
              {z.extraPrice.amount > 0 && <span className="block text-xs text-mute">+<Price money={z.extraPrice} /></span>}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function PlacementControls({
  zoneName,
  designName,
  placement,
  onChange,
  onRemove,
}: {
  zoneName: string
  designName: string
  placement: EditablePlacement
  onChange: (patch: Partial<EditablePlacement>) => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  return (
    <section aria-label={t('studio.selected')} className="border border-ink-line p-4">
      <p className="label text-mute">{t('studio.selected')}</p>
      <p className="mt-1 font-semibold">
        {zoneName} — {designName}
      </p>
      <label className="mt-4 block">
        <span className="label flex justify-between">
          {t('studio.size')} <span className="tabular-nums text-mute">{Math.round(placement.scale * 100)}%</span>
        </span>
        <input
          type="range"
          min={0.2}
          max={1}
          step={0.01}
          value={placement.scale}
          onChange={(e) => onChange({ scale: Number(e.target.value) })}
          className="mt-2 w-full accent-[#E30613]"
        />
      </label>
      <label className="mt-4 block">
        <span className="label flex justify-between">
          {t('studio.rotation')} <span className="tabular-nums text-mute">{Math.round(placement.rotation)}°</span>
        </span>
        <input
          type="range"
          min={-180}
          max={180}
          step={1}
          value={placement.rotation}
          onChange={(e) => onChange({ rotation: Number(e.target.value) })}
          className="mt-2 w-full accent-[#E30613]"
        />
      </label>
      <div className="mt-4 flex gap-3">
        <button type="button" className="label border border-ink-line px-3 py-2 hover:border-paper" onClick={() => onChange({ offsetX: 0, offsetY: 0, rotation: 0 })}>
          {t('studio.center')}
        </button>
        <button type="button" className="label border border-signal/60 px-3 py-2 text-signal hover:bg-signal hover:text-paper" onClick={onRemove}>
          {t('studio.remove')}
        </button>
      </div>
    </section>
  )
}

export function DesignLibrary({
  designs,
  zones,
  selectedZone,
  activeTag,
  onTag,
  onPick,
}: {
  designs: Design[]
  zones: Zone[]
  selectedZone?: Zone
  activeTag?: string
  onTag: (tag: string | undefined) => void
  onPick: (design: Design) => void
}) {
  const { t } = useTranslation()
  const zoneIds = new Set(zones.map((z) => z.id))
  // Seuls les designs posables sur ce vêtement ; filtre par étiquette (EF-17)
  const usable = designs.filter((d) => d.zoneIds.some((id) => zoneIds.has(id)))
  const tags = [...new Set(usable.flatMap((d) => d.tags))].sort()
  const visible = activeTag ? usable.filter((d) => d.tags.includes(activeTag)) : usable

  return (
    <fieldset>
      <legend className="label mb-3">{t('studio.designs')}</legend>
      <div className="mb-4 flex flex-wrap gap-2">
        {[undefined, ...tags].map((tag) => (
          <button
            key={tag ?? 'all'}
            type="button"
            aria-pressed={activeTag === tag}
            onClick={() => onTag(tag)}
            className={`label border px-3 py-1.5 text-[0.65rem] ${activeTag === tag ? 'border-paper text-paper' : 'border-ink-line text-mute hover:text-paper'}`}
          >
            {tag ?? t('studio.allDesigns')}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {visible.map((d) => {
          const compatible = !selectedZone || d.zoneIds.includes(selectedZone.id)
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onPick(d)}
              disabled={!compatible}
              title={compatible ? d.name : `${d.name} — ${t('studio.incompatible')}`}
              className="group border border-ink-line p-2 text-left transition-colors hover:border-paper disabled:cursor-not-allowed disabled:opacity-25"
            >
              {/* Damier neutre : les designs blancs comme noirs restent visibles */}
              <span className="flex aspect-square items-center justify-center bg-[repeating-conic-gradient(#555_0_25%,#777_0_50%)] bg-[length:16px_16px] p-2">
                <img src={d.thumbnailUrl} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
              </span>
              <span className="mt-1 block truncate text-xs">{d.name}</span>
              {d.premium && <span className="label block text-[0.6rem] text-signal">{t('studio.premium')} +<Price money={d.extraPrice} /></span>}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
