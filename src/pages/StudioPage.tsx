import { useQuery } from '@tanstack/react-query'
import type Konva from 'konva'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { Price } from '@/components/shop/Price'
import { toProblem } from '@/lib/api/client'
import {
  studioApi,
  useDesigns,
  useSharedCustomization,
  useStudioConfig,
  useStudioGarmentTypes,
  type Design,
  type Placement,
  type StudioConfig,
} from '@/lib/api/studio'
import { useCartDrawer, useCartStore } from '@/stores/cartStore'
import { clampPlacement, designAspect, zoneAspect } from '@/studio/geometry'
import { DesignTextures, type Textures } from '@/studio/DesignTextures'
import { PreviewExporter } from '@/studio/PreviewExporter'
import { DesignLibrary, GarmentPicker, PlacementControls, Segmented, ZoneList } from '@/studio/StudioControls'
import { StudioScene, STUDIO_BACKDROP } from '@/studio/StudioScene'
import { ZOOM_MAX, ZOOM_MIN, useStudioStore, type EditablePlacement } from '@/studio/studioStore'
import { useImages } from '@/studio/useImages'
import type { AngleRequest } from '@/studio/Studio3D'
import { usePageTitle } from '@/i18n/live'

const NUDGE = 0.01

// Three.js : fichier séparé, téléchargé en parallèle de la page (le mannequin 3D est la vue par défaut)
const studio3d = import('@/studio/Studio3D')
const Studio3D = lazy(() => studio3d)

const ANGLES = [
  { key: 'front', angle: 0 },
  { key: 'left', angle: Math.PI / 2 },
  { key: 'back', angle: Math.PI },
  { key: 'right', angle: -Math.PI / 2 },
] as const

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(t)
  }, [value, delay])
  return debounced
}

/** Custom Studio (UC6, EF-14 à EF-25) : rendu Konva dans le navigateur, prix et validation côté serveur. */
export default function StudioPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const sharedToken = params.get('c')
  const store = useStudioStore()
  const types = useStudioGarmentTypes()
  const shared = useSharedCustomization(sharedToken)
  usePageTitle(t('studio.title'))
  const config = useStudioConfig(store.garmentTypeId)
  const designs = useDesigns()

  // Création partagée : restaurée une seule fois ; sinon premier vêtement disponible
  const restoredRef = useRef(false)
  useEffect(() => {
    if (sharedToken && shared.data && !restoredRef.current) {
      restoredRef.current = true
      const c = shared.data
      useStudioStore.getState().restore({
        garmentTypeId: c.garmentTypeId,
        mannequin: c.mannequin,
        colorId: c.colorId,
        sizeId: c.sizeId,
        placements: Object.fromEntries(c.placements.map(({ zoneCode, ...p }) => [zoneCode, p])),
      })
    } else if (!sharedToken && store.garmentTypeId === undefined && types.data?.[0]) {
      store.selectGarment(types.data[0].id)
    }
  }, [sharedToken, shared.data, types.data, store])

  // Couleur par défaut : la première proposée ; mannequin repli si l'un des deux n'a pas de mockup
  useEffect(() => {
    const c = config.data
    if (!c) return
    if (store.colorId === undefined || !c.colors.some((col) => col.id === store.colorId)) {
      if (c.colors[0]) store.setColor(c.colors[0].id)
    }
    if (!c.mockups.some((m) => m.mannequin === store.mannequin) && c.mockups[0]) {
      store.setMannequin(c.mockups[0].mannequin)
    }
  }, [config.data, store])

  if (sharedToken && shared.isError) {
    return <StudioMessage text={t('studio.sharedNotFound')} />
  }
  if (types.isPending || (sharedToken && shared.isPending)) {
    return <StudioMessage text={sharedToken ? t('studio.loadingShared') : t('common.loading')} />
  }
  if (types.data && types.data.length === 0) {
    return <StudioMessage text={t('studio.unavailable')} />
  }

  return (
    <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-24 md:px-10 md:pt-28">
      <header className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <h1 className="text-5xl md:text-6xl">{t('studio.title')}</h1>
        <p className="max-w-xl text-sm text-mute md:text-base">{t('studio.intro')}</p>
      </header>
      {config.data && designs.data ? (
        <StudioWorkspace
          config={config.data}
          designs={designs.data}
          picker={<GarmentPicker types={types.data ?? []} selectedId={store.garmentTypeId} onSelect={store.selectGarment} />}
        />
      ) : (
        <div className="mt-10 aspect-[5/6] max-w-xl animate-pulse" style={{ backgroundColor: STUDIO_BACKDROP }} />
      )}
    </div>
  )
}

function StudioMessage({ text }: { text: string }) {
  return (
    <div className="mx-auto max-w-screen-2xl px-5 pb-32 pt-40 md:px-10">
      <p className="text-3xl font-display uppercase">{text}</p>
    </div>
  )
}

const CANVAS_BUTTON =
  'label border border-ink/25 bg-white/70 px-3 py-2 text-[0.62rem] tracking-[0.14em] text-ink backdrop-blur transition-colors hover:bg-ink hover:text-paper aria-pressed:bg-ink aria-pressed:text-paper'

function StudioWorkspace({ config, designs, picker }: { config: StudioConfig; designs: Design[]; picker: ReactNode }) {
  const { t } = useTranslation()
  const store = useStudioStore()
  const addToCart = useCartStore((s) => s.add)
  const openCart = useCartDrawer((s) => s.openCart)
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage>(null)
  const [width, setWidth] = useState(480)
  const [pan, setPan] = useState<{ x: number; y: number } | undefined>()
  const [action, setAction] = useState<'cart' | 'save' | null>(null)
  const [textures, setTextures] = useState<Textures | null>(null)
  // Présentation : le mannequin tourne tout seul jusqu'à la première interaction (jamais si animations réduites)
  const [spinning, setSpinning] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [fullBody, setFullBody] = useState(false)
  const [request, setRequest] = useState<AngleRequest | null>(null)
  const turnTo = (angle: number) => {
    setSpinning(false)
    setRequest({ angle, nonce: Date.now() })
  }
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string; shareUrl?: string } | null>(null)

  const mockupFor = (view: 'FRONT' | 'BACK') =>
    config.mockups.find((m) => m.mannequin === store.mannequin && m.view === view) ??
    config.mockups.find((m) => m.view === view)
  const mockup = mockupFor(store.view)
  const color = config.colors.find((c) => c.id === store.colorId) ?? config.colors[0]
  const designsById = useMemo(() => new Map(designs.map((d) => [d.id, d])), [designs])
  const zoneByCode = useMemo(() => new Map(config.zones.map((z) => [z.code, z])), [config.zones])

  // Toutes les couches du mannequin courant + designs posés (les deux vues : utile à l'export)
  const front = mockupFor('FRONT')
  const back = mockupFor('BACK')
  const urls = [front, back].flatMap((m) => (m ? [m.baseLayerUrl, m.maskUrl, m.shadowLayerUrl] : []))
  Object.values(store.placements).forEach((p) => urls.push(designsById.get(p.designId)?.fileUrl))
  const { images, ready } = useImages(urls)

  // Largeur du canvas = largeur de sa colonne (mobile-first), plafonnée pour rester net
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.min(704, Math.floor(entry.contentRect.width)))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const placements: Placement[] = Object.entries(store.placements).map(([zoneCode, p]) => ({ zoneCode, ...p }))
  const quoteRequest = useDebounced(
    { garmentTypeId: config.id, colorId: color?.id ?? 0, mannequin: store.mannequin, placements },
    300,
  )
  const quote = useQuery({
    queryKey: ['studio', 'quote', quoteRequest],
    queryFn: () => studioApi.quote(quoteRequest),
    enabled: quoteRequest.placements.length > 0 && quoteRequest.colorId > 0,
    placeholderData: (prev) => prev,
    retry: false,
  })
  const total = placements.length > 0 && quote.data ? quote.data.total : config.basePrice

  /** Ajuste un placement en le gardant dans sa zone (même règle que le serveur). */
  const constrained = (zoneCode: string, p: EditablePlacement): EditablePlacement => {
    const zone = zoneByCode.get(zoneCode)
    const design = designsById.get(p.designId)
    const m = zone ? mockupFor(zone.view) : undefined
    if (!zone || !design || !m) return p
    return clampPlacement(designAspect(design), zoneAspect(zone, m.widthPx, m.heightPx), p)
  }
  const updatePlacement = (zoneCode: string, patch: Partial<EditablePlacement>) => {
    const current = store.placements[zoneCode]
    if (current) store.place(zoneCode, constrained(zoneCode, { ...current, ...patch }))
  }

  const pickDesign = (design: Design) => {
    const compatible = config.zones.filter((z) => design.zoneIds.includes(z.id))
    const selected = compatible.find((z) => z.code === store.selectedZone)
    const target =
      selected ??
      compatible.find((z) => z.view === store.view && !store.placements[z.code]) ??
      compatible.find((z) => z.view === store.view) ??
      compatible[0]
    if (!target) return
    const initial = { designId: design.id, scale: target.code.startsWith('SLEEVE') ? 1 : 0.8, offsetX: 0, offsetY: 0, rotation: 0 }
    store.place(target.code, constrained(target.code, initial))
    if (target.view !== store.view) store.setView(target.view)
    turnTo(target.view === 'FRONT' ? 0 : Math.PI)
    setFeedback(null)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const code = store.selectedZone
    const p = code ? store.placements[code] : undefined
    if (!code || !p) return
    const moves: Record<string, [number, number]> = { ArrowLeft: [-NUDGE, 0], ArrowRight: [NUDGE, 0], ArrowUp: [0, -NUDGE], ArrowDown: [0, NUDGE] }
    const move = moves[e.key]
    if (move) {
      e.preventDefault()
      updatePlacement(code, { offsetX: p.offsetX + move[0], offsetY: p.offsetY + move[1] })
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      store.remove(code)
    }
  }

  const size = config.sizes.find((s) => s.id === store.sizeId)
  const canOrder = placements.length > 0 && !quote.isError

  const submit = async (previews: { front: string; back: string }) => {
    const kind = action
    try {
      const created = await studioApi.create({
        garmentTypeId: config.id,
        colorId: color!.id,
        sizeId: store.sizeId,
        mannequin: store.mannequin,
        placements,
        previewFront: previews.front,
        previewBack: previews.back,
        save: kind === 'save',
      })
      if (kind === 'cart' && size && color) {
        addToCart({
          key: `c:${created.id}`,
          customizationId: created.id,
          name: `${t('studio.title')} — ${config.name}`,
          colorName: color.name,
          sizeLabel: size.label,
          imageUrl: created.previewFrontUrl,
          unitPrice: created.price,
        })
        setFeedback({ kind: 'ok', text: t('studio.added') })
        openCart()
      } else if (created.shareToken) {
        setFeedback({ kind: 'ok', text: t('studio.shareReady'), shareUrl: `${window.location.origin}/studio?c=${created.shareToken}` })
      }
    } catch (e) {
      setFeedback({ kind: 'error', text: toProblem(e).detail ?? t('common.error') })
    } finally {
      setAction(null)
    }
  }

  const selectedPlacement = store.selectedZone ? store.placements[store.selectedZone] : undefined
  const hasFemale = config.mockups.some((m) => m.mannequin === 'FEMALE')
  const hasMale = config.mockups.some((m) => m.mannequin === 'MALE')

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
      {/* Canvas */}
      <section className="lg:sticky lg:top-24 lg:self-start">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label={t('studio.mode')}
            value={store.mode}
            options={[{ value: '3d', label: t('studio.view3d') }, { value: '2d', label: t('studio.view2d') }]}
            onChange={(v) => store.setMode(v as '2d' | '3d')}
          />
          {store.mode === '2d' && <Segmented
            label={t('studio.view')}
            value={store.view}
            options={[{ value: 'FRONT', label: t('studio.front') }, { value: 'BACK', label: t('studio.back') }]}
            onChange={(v) => {
              store.setView(v as 'FRONT' | 'BACK')
              setPan(undefined)
            }}
          />}
          {store.mode === '3d' && <Segmented
            label={t('studio.angle')}
            value={spinning ? '' : store.view === 'FRONT' ? 'front' : 'back'}
            options={ANGLES.map((a) => ({ value: a.key, label: t(`studio.${a.key}`) }))}
            onChange={(v) => turnTo(ANGLES.find((a) => a.key === v)!.angle)}
          />}
          {store.mode === '2d' && <div className="flex items-center gap-2" role="group" aria-label={t('studio.zoom')}>
            <button type="button" className="label h-9 w-9 border border-ink-line hover:border-paper disabled:opacity-30" aria-label={t('studio.zoomOut')} disabled={store.zoom <= ZOOM_MIN} onClick={() => { store.setZoom(store.zoom - 0.5); setPan(undefined) }}>−</button>
            <span className="label w-12 text-center tabular-nums text-mute">{Math.round(store.zoom * 100)}%</span>
            <button type="button" className="label h-9 w-9 border border-ink-line hover:border-paper disabled:opacity-30" aria-label={t('studio.zoomIn')} disabled={store.zoom >= ZOOM_MAX} onClick={() => { store.setZoom(store.zoom + 0.5); setPan(undefined) }}>+</button>
          </div>}
        </div>
        <div
          ref={containerRef}
          tabIndex={0}
          role="img"
          aria-label={store.mode === '3d' ? t('studio.canvas3dLabel') : t('studio.canvasLabel', { view: store.view === 'FRONT' ? t('studio.front') : t('studio.back') })}
          onKeyDown={onKeyDown}
          className="relative w-full max-w-[640px] overflow-hidden lg:max-w-[max(26rem,min(44rem,calc((100dvh-15rem)*5/6)))] outline-none focus-visible:ring-2 focus-visible:ring-signal"
          style={{ backgroundColor: STUDIO_BACKDROP }}
        >
          {store.mode === '3d' && color ? (
            // data-lenis-prevent : la molette fait tourner / zoomer le modèle au lieu de faire défiler la page
            <div className="relative aspect-[5/6] w-full" data-lenis-prevent>
              <Suspense fallback={<div className="label flex h-full items-center justify-center text-ink/60">{t('studio.loading3d')}</div>}>
                <Studio3D
                  garmentCode={config.code}
                  colorHex={color.hex}
                  mannequin={store.mannequin}
                  textures={textures}
                  model3d={config.model3d}
                  fallback={<p className="p-6 text-sm text-ink">{t('studio.unsupported3d')}</p>}
                  zones={config.zones}
                  placements={store.placements}
                  fullBody={fullBody}
                  spinning={spinning}
                  request={request}
                  onInteract={() => setSpinning(false)}
                  onFacing={store.setView}
                  onSelectZone={store.selectZone}
                  onMove={(zone, offsetX, offsetY) => updatePlacement(zone, { offsetX, offsetY })}
                />
              </Suspense>
              <div className="absolute inset-x-3 bottom-3 flex justify-between gap-2">
                <button type="button" aria-pressed={spinning} onClick={() => setSpinning((s) => !s)} className={CANVAS_BUTTON}>
                  {t('studio.autoRotate')}
                </button>
                <button type="button" onClick={() => setFullBody((f) => !f)} className={CANVAS_BUTTON}>
                  {t(fullBody ? 'studio.closeUp' : 'studio.fullBody')}
                </button>
              </div>
            </div>
          ) : mockup && color && ready ? (
            <StudioScene
              ref={stageRef}
              config={config}
              mockup={mockup}
              view={store.view}
              colorHex={color.hex}
              placements={store.placements}
              designsById={designsById}
              images={images}
              width={width}
              zoom={store.zoom}
              pan={pan}
              interactive
              selectedZone={store.selectedZone}
              onSelectZone={store.selectZone}
              onMove={(zone, offsetX, offsetY) => updatePlacement(zone, { offsetX, offsetY })}
              onPan={setPan}
            />
          ) : (
            <div className="aspect-[5/6] w-full animate-pulse" />
          )}
        </div>
        <p className="mt-3 text-xs text-mute">{store.mode === '3d' ? t('studio.view3dHint') : t('studio.placeHint')}</p>
      </section>

      {/* Commandes : tout le parcours est faisable au clavier, sans le canvas */}
      <section className="flex flex-col gap-8">
        {picker}
        <div className="flex flex-wrap gap-8">
          <Segmented
            label={t('studio.mannequin')}
            value={store.mannequin}
            options={[
              { value: 'MALE', label: t('studio.male'), disabled: !hasMale },
              { value: 'FEMALE', label: t('studio.female'), disabled: !hasFemale },
            ]}
            onChange={(v) => store.setMannequin(v as 'MALE' | 'FEMALE')}
          />
          <fieldset>
            <legend className="label mb-3">
              {t('studio.color')} <span className="ml-2 normal-case tracking-normal text-mute">{color?.name}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {config.colors.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={c.id === color?.id}
                  aria-label={c.name}
                  title={c.name}
                  onClick={() => store.setColor(c.id)}
                  className={`relative h-10 w-10 rounded-full border-2 ${c.id === color?.id ? 'border-paper' : 'border-transparent hover:border-mute'}`}
                >
                  <span className="absolute inset-1 rounded-full border border-paper/20" style={{ backgroundColor: c.hex }} />
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <ZoneList
          zones={config.zones}
          view={store.view}
          placements={store.placements}
          designsById={designsById}
          selectedZone={store.selectedZone}
          onSelect={(zone) => {
            store.selectZone(zone.code)
            if (zone.view !== store.view) store.setView(zone.view)
            turnTo(zone.view === 'FRONT' ? 0 : Math.PI)
          }}
        />

        {selectedPlacement && store.selectedZone && (
          <PlacementControls
            zoneName={zoneByCode.get(store.selectedZone)?.name ?? store.selectedZone}
            designName={designsById.get(selectedPlacement.designId)?.name ?? ''}
            placement={selectedPlacement}
            onChange={(patch) => updatePlacement(store.selectedZone!, patch)}
            onRemove={() => store.remove(store.selectedZone!)}
          />
        )}

        <DesignLibrary
          designs={designs}
          zones={config.zones}
          selectedZone={store.selectedZone ? zoneByCode.get(store.selectedZone) : undefined}
          activeTag={store.activeTag}
          onTag={store.setTag}
          onPick={pickDesign}
        />

        {/* Prix, taille, actions */}
        <div className="border-t border-ink-line pt-8">
          <div className="flex items-baseline justify-between gap-4">
            <span className="label">{t('studio.price')}</span>
            <Price money={total} className={`text-2xl ${quote.isFetching ? 'opacity-60' : ''}`} />
          </div>
          {quote.data && placements.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-mute">
              <li className="flex justify-between"><span>{t('studio.base')} — {config.name}</span><Price money={quote.data.base} /></li>
              {quote.data.lines.map((l) => (
                <li key={l.zoneCode} className="flex justify-between">
                  <span>{zoneByCode.get(l.zoneCode)?.name} · {designsById.get(l.designId)?.name}</span>
                  <Price money={{ ...l.zoneExtra, amount: l.zoneExtra.amount + l.designExtra.amount }} />
                </li>
              ))}
            </ul>
          )}
          {quote.isError && <p role="alert" className="mt-3 text-sm text-signal">{toProblem(quote.error).detail}</p>}

          <fieldset className="mt-6">
            <legend className="label mb-3">{t('product.size')}</legend>
            <div className="grid grid-cols-6 gap-2">
              {config.sizes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={s.id === store.sizeId}
                  onClick={() => store.setSize(s.id)}
                  className={`h-11 border text-sm ${s.id === store.sizeId ? 'border-paper bg-paper text-ink' : 'border-ink-line hover:border-mute'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>

          {!canOrder && placements.length === 0 && <p className="mt-4 text-sm text-mute">{t('studio.emptyCanvas')}</p>}
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              className="btn-signal w-full disabled:cursor-not-allowed disabled:bg-ink-line disabled:text-mute"
              disabled={!canOrder || !size || action !== null || !front || !back}
              onClick={() => { setFeedback(null); setAction('cart') }}
            >
              {action === 'cart' ? t('studio.adding') : size ? t('studio.addToCart') : t('studio.chooseSize')}
            </button>
            <button
              type="button"
              className="btn-ghost w-full disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!canOrder || action !== null || !front || !back}
              onClick={() => { setFeedback(null); setAction('save') }}
            >
              {action === 'save' ? t('studio.saving') : t('studio.save')}
            </button>
          </div>
          <div aria-live="polite" className="mt-4 min-h-6 text-sm">
            {feedback && <Feedback feedback={feedback} />}
          </div>
        </div>
      </section>

      {store.mode === '3d' && front && back && ready && (
        <DesignTextures
          config={config}
          front={front}
          back={back}
          placements={store.placements}
          designsById={designsById}
          images={images}
          selectedZone={store.selectedZone}
          onTextures={setTextures}
        />
      )}
      {action && front && back && color && ready && (
        <PreviewExporter
          front={front}
          back={back}
          config={config}
          colorHex={color.hex}
          placements={store.placements}
          designsById={designsById}
          images={images}
          onDone={(previews) => void submit(previews)}
          onError={() => {
            setFeedback({ kind: 'error', text: t('common.error') })
            setAction(null)
          }}
        />
      )}
    </div>
  )
}

function Feedback({ feedback }: { feedback: { kind: 'ok' | 'error'; text: string; shareUrl?: string } }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  if (feedback.kind === 'error') return <p role="alert" className="text-signal">{feedback.text}</p>
  return (
    <div>
      <p className="label text-signal">{feedback.text}</p>
      {feedback.shareUrl && (
        <div className="mt-3 flex gap-2">
          <input readOnly value={feedback.shareUrl} aria-label={t('studio.shareReady')} className="h-10 min-w-0 flex-1 border border-ink-line bg-transparent px-3 text-xs" onFocus={(e) => e.target.select()} />
          <button
            type="button"
            className="label shrink-0 border border-ink-line px-3 hover:border-paper"
            onClick={() => void navigator.clipboard.writeText(feedback.shareUrl!).then(() => setCopied(true))}
          >
            {copied ? t('studio.copied') : t('studio.copy')}
          </button>
        </div>
      )}
    </div>
  )
}
