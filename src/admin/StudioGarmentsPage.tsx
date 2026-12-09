import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  adminApi,
  cleanI18n,
  studioAdminApi,
  type AdminGarmentType,
  type AdminMockup,
  type AdminZone,
  type GarmentView,
  type Mannequin,
  type ReferenceData,
  type ZonePayload,
} from '@/lib/api/admin'
import { formatAmount, fr } from './format'
import { Button, Field, LocalizedField, ProblemBanner, Section, Select, TextInput } from './ui'

/** Studio — vêtements personnalisables : prix de base, couleurs, mockups (calques) et zones d'impression. */
export default function StudioGarmentsPage() {
  const refs = useQuery({ queryKey: ['admin', 'refs'], queryFn: adminApi.referenceData })
  const types = useQuery({ queryKey: ['admin', 'garment-types'], queryFn: studioAdminApi.garmentTypes.list })
  const [selectedId, setSelectedId] = useState<number | undefined>()
  const selected = types.data?.find((g) => g.id === (selectedId ?? types.data?.[0]?.id))

  return (
    <div className="max-w-6xl space-y-6">
      <h1 className="text-4xl">Studio — vêtements</h1>
      <p className="max-w-2xl text-sm text-mute">
        Un vêtement apparaît dans le Custom Studio s'il est personnalisable, actif et possède au moins un mockup.
        Les zones sont en coordonnées relatives (0 à 1) au mockup ; elles sont communes aux mannequins homme et femme.
      </p>
      <ProblemBanner problem={types.error ?? refs.error} />
      <div className="flex flex-wrap gap-2">
        {types.data?.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setSelectedId(g.id)}
            className={`border px-4 py-2 text-sm ${g.id === selected?.id ? 'border-signal' : 'border-ink-line hover:border-mute'}`}
          >
            {fr(g.name)} <span className="text-xs text-mute">{g.customizable ? '· Studio' : '· hors Studio'}</span>
          </button>
        ))}
      </div>
      {selected && refs.data && (
        <div key={selected.id} className="space-y-6">
          <GarmentForm type={selected} refs={refs.data} />
          <MockupsSection type={selected} />
          <Model3dSection type={selected} />
          <ZonesSection type={selected} />
        </div>
      )}
    </div>
  )
}

function GarmentForm({ type, refs }: { type: AdminGarmentType; refs: ReferenceData }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    code: type.code,
    name: type.name,
    price: type.customBasePrice.amount,
    customizable: type.customizable,
    active: type.active,
    position: type.position,
    colorIds: type.colorIds,
  })
  const save = useMutation({
    mutationFn: () =>
      studioAdminApi.garmentTypes.update(type.id, {
        code: form.code,
        name: cleanI18n(form.name) ?? {},
        customBasePrice: form.price,
        customizable: form.customizable,
        active: form.active,
        position: form.position,
        colorIds: form.colorIds,
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'garment-types'] }),
  })
  return (
    <Section title="Vêtement" actions={<Button onClick={() => save.mutate()} disabled={save.isPending}>Enregistrer</Button>}>
      <div className="space-y-4">
        <ProblemBanner problem={save.error} />
        {save.isSuccess && <p className="text-xs text-emerald-400">Enregistré.</p>}
        <LocalizedField label="Nom" value={form.name} onChange={(name) => setForm({ ...form, name })} required />
        <div className="grid gap-4 md:grid-cols-4">
          <Field label="Code">
            <TextInput value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          </Field>
          <Field label="Prix de base Studio (F CFA)" hint={`Actuel : ${formatAmount(type.customBasePrice.amount, type.customBasePrice.currency)}`}>
            <TextInput type="number" min={0} step={500} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
          </Field>
          <Field label="Ordre">
            <TextInput type="number" min={0} value={form.position} onChange={(e) => setForm({ ...form, position: Number(e.target.value) })} />
          </Field>
          <div className="flex flex-col justify-end gap-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-[#E30613]" checked={form.customizable} onChange={(e) => setForm({ ...form, customizable: e.target.checked })} />Personnalisable</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-[#E30613]" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />Actif</label>
          </div>
        </div>
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-mute">Couleurs proposées</legend>
          <div className="flex flex-wrap gap-3">
            {refs.colors.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="accent-[#E30613]"
                  checked={form.colorIds.includes(c.id)}
                  onChange={(e) => setForm({ ...form, colorIds: e.target.checked ? [...form.colorIds, c.id] : form.colorIds.filter((x) => x !== c.id) })}
                />
                <span className="h-4 w-4 rounded-full border border-paper/30" style={{ backgroundColor: c.hex }} />
                {fr(c.name)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </Section>
  )
}

const SLOTS: { mannequin: Mannequin; view: GarmentView; label: string }[] = [
  { mannequin: 'MALE', view: 'FRONT', label: 'Homme — face' },
  { mannequin: 'MALE', view: 'BACK', label: 'Homme — dos' },
  { mannequin: 'FEMALE', view: 'FRONT', label: 'Femme — face' },
  { mannequin: 'FEMALE', view: 'BACK', label: 'Femme — dos' },
]

function MockupsSection({ type }: { type: AdminGarmentType }) {
  const mockups = useQuery({ queryKey: ['admin', 'mockups', type.id], queryFn: () => studioAdminApi.mockups.list(type.id) })
  return (
    <Section title="Mockups (calques de rendu)">
      <p className="mb-4 text-xs text-mute">
        Base = mannequin (non teinté) · Masque = silhouette du vêtement, opaque (teintée par la couleur) · Ombres = plis en niveaux de
        gris, appliqués en « multiply ». PNG transparents de mêmes dimensions.
      </p>
      <ProblemBanner problem={mockups.error} />
      <div className="grid gap-4 md:grid-cols-2">
        {SLOTS.map((slot) => (
          <MockupSlot
            key={slot.label}
            type={type}
            slot={slot}
            mockup={mockups.data?.find((m) => m.mannequin === slot.mannequin && m.view === slot.view)}
          />
        ))}
      </div>
    </Section>
  )
}

function MockupSlot({ type, slot, mockup }: { type: AdminGarmentType; slot: (typeof SLOTS)[number]; mockup?: AdminMockup }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    baseLayerUrl: mockup?.baseLayerUrl ?? '',
    maskUrl: mockup?.maskUrl ?? '',
    shadowLayerUrl: mockup?.shadowLayerUrl ?? '',
    widthPx: mockup?.widthPx ?? 1000,
    heightPx: mockup?.heightPx ?? 1200,
  })
  const refresh = () => void qc.invalidateQueries({ queryKey: ['admin', 'mockups', type.id] })
  const save = useMutation({
    mutationFn: () => {
      const body = { garmentTypeId: type.id, mannequin: slot.mannequin, view: slot.view, ...form }
      return mockup ? studioAdminApi.mockups.update(mockup.id, body) : studioAdminApi.mockups.create(body)
    },
    onSuccess: refresh,
  })
  const upload = useMutation({
    mutationFn: async ({ field, file }: { field: 'baseLayerUrl' | 'maskUrl' | 'shadowLayerUrl'; file: File }) => ({ field, up: await adminApi.upload(file, 'MOCKUPS') }),
    onSuccess: ({ field, up }) =>
      setForm((f) => ({ ...f, [field]: up.url, ...(up.width && up.height ? { widthPx: up.width, heightPx: up.height } : {}) })),
  })
  const layer = (field: 'baseLayerUrl' | 'maskUrl' | 'shadowLayerUrl', label: string) => (
    <Field label={label}>
      <div className="flex gap-2">
        <TextInput value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} />
        <label className="flex h-10 shrink-0 cursor-pointer items-center border border-ink-line px-3 text-xs uppercase hover:border-paper">
          Fichier
          <input type="file" accept="image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload.mutate({ field, file: e.target.files[0] })} />
        </label>
      </div>
    </Field>
  )
  return (
    <div className="border border-ink-line p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold">{slot.label}</p>
        <span className={`text-xs ${mockup ? 'text-emerald-400' : 'text-mute'}`}>{mockup ? 'Configuré' : 'Absent'}</span>
      </div>
      <div className="flex gap-4">
        <div className="relative aspect-[5/6] w-24 shrink-0 bg-[#d6d5d1]">
          {form.baseLayerUrl && <img src={form.baseLayerUrl} alt="" className="absolute inset-0 h-full w-full" />}
          {form.maskUrl && <img src={form.maskUrl} alt="" className="absolute inset-0 h-full w-full opacity-70" />}
          {form.shadowLayerUrl && <img src={form.shadowLayerUrl} alt="" className="absolute inset-0 h-full w-full mix-blend-multiply" />}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          {layer('baseLayerUrl', 'Base *')}
          {layer('maskUrl', 'Masque')}
          {layer('shadowLayerUrl', 'Ombres')}
        </div>
      </div>
      <div className="mt-3 flex items-end gap-2">
        <Field label="Largeur px"><TextInput type="number" min={1} value={form.widthPx} onChange={(e) => setForm({ ...form, widthPx: Number(e.target.value) })} className="w-24" /></Field>
        <Field label="Hauteur px"><TextInput type="number" min={1} value={form.heightPx} onChange={(e) => setForm({ ...form, heightPx: Number(e.target.value) })} className="w-24" /></Field>
        <Button className="ml-auto" disabled={!form.baseLayerUrl || save.isPending} onClick={() => save.mutate()}>
          {mockup ? 'Enregistrer' : 'Créer'}
        </Button>
      </div>
      <div className="mt-2"><ProblemBanner problem={save.error ?? upload.error} /></div>
    </div>
  )
}

const ZONE_CODES = ['CHEST_CENTER', 'CHEST_LEFT', 'BACK', 'SLEEVE_LEFT', 'SLEEVE_RIGHT']

function ZonesSection({ type }: { type: AdminGarmentType }) {
  const qc = useQueryClient()
  const zones = useQuery({ queryKey: ['admin', 'zones', type.id], queryFn: () => studioAdminApi.zones.list(type.id) })
  const mockups = useQuery({ queryKey: ['admin', 'mockups', type.id], queryFn: () => studioAdminApi.mockups.list(type.id) })
  const [view, setView] = useState<GarmentView>('FRONT')
  const [editing, setEditing] = useState<ZonePayload & { id?: number }>()
  const refresh = () => void qc.invalidateQueries({ queryKey: ['admin', 'zones', type.id] })
  const save = useMutation({
    mutationFn: (z: ZonePayload & { id?: number }) => {
      const { id, ...body } = z
      return id ? studioAdminApi.zones.update(id, body) : studioAdminApi.zones.create(body)
    },
    onSuccess: () => {
      refresh()
      setEditing(undefined)
    },
  })
  const remove = useMutation({ mutationFn: (id: number) => studioAdminApi.zones.remove(id), onSuccess: refresh })
  const preview = mockups.data?.find((m) => m.view === view && m.mannequin === 'MALE') ?? mockups.data?.find((m) => m.view === view)
  const visible = zones.data?.filter((z) => z.view === view) ?? []
  const toPayload = (z: AdminZone): ZonePayload & { id: number } => ({ ...z, extraPrice: z.extraPrice.amount })

  return (
    <Section
      title="Zones d'impression"
      actions={
        <div className="flex gap-2">
          {(['FRONT', 'BACK'] as const).map((v) => (
            <Button key={v} variant={v === view ? 'primary' : 'ghost'} onClick={() => setView(v)}>{v === 'FRONT' ? 'Face' : 'Dos'}</Button>
          ))}
        </div>
      }
    >
      <ProblemBanner problem={zones.error ?? save.error ?? remove.error} />
      <div className="mt-3 grid gap-6 md:grid-cols-[260px_1fr]">
        {/* Aperçu : les zones dessinées sur le mockup, celle en cours d'édition en rouge */}
        <div className="relative aspect-[5/6] w-full bg-[#d6d5d1]">
          {preview && <img src={preview.baseLayerUrl} alt="" className="absolute inset-0 h-full w-full" />}
          {preview?.maskUrl && <img src={preview.maskUrl} alt="" className="absolute inset-0 h-full w-full opacity-60" />}
          {[...visible.map(toPayload).filter((z) => z.id !== editing?.id), ...(editing && editing.view === view ? [editing] : [])].map((z) => (
            <span
              key={z.id ?? 'new'}
              className={`absolute border-2 ${z === editing ? 'border-signal bg-signal/15' : 'border-dashed border-ink/60'}`}
              style={{ left: `${z.x * 100}%`, top: `${z.y * 100}%`, width: `${z.width * 100}%`, height: `${z.height * 100}%` }}
              title={z.code}
            />
          ))}
        </div>
        <div className="space-y-3">
          {visible.map((z) => (
            <div key={z.id} className="flex flex-wrap items-center gap-3 border border-ink-line px-3 py-2 text-sm">
              <span className="font-semibold">{z.code}</span>
              <span className="text-mute">{fr(z.name)}</span>
              <span className="text-xs text-mute">x {z.x} · y {z.y} · {z.width} × {z.height}</span>
              <span className="text-xs">+{formatAmount(z.extraPrice.amount, z.extraPrice.currency)}</span>
              {!z.active && <span className="text-xs text-signal">inactive</span>}
              <span className="ml-auto flex gap-2">
                <Button variant="ghost" onClick={() => setEditing(toPayload(z))}>Modifier</Button>
                <Button variant="danger" onClick={() => window.confirm(`Supprimer la zone ${z.code} ?`) && remove.mutate(z.id)}>×</Button>
              </span>
            </div>
          ))}
          {!editing && (
            <Button
              variant="ghost"
              onClick={() =>
                setEditing({ garmentTypeId: type.id, code: '', name: { fr: '' }, view, x: 0.37, y: 0.3, width: 0.26, height: 0.24, extraPrice: 0, position: 0, active: true })
              }
            >
              + Nouvelle zone ({view === 'FRONT' ? 'face' : 'dos'})
            </Button>
          )}
          {editing && <ZoneEditor zone={editing} onChange={setEditing} onSave={() => save.mutate(editing)} onCancel={() => setEditing(undefined)} saving={save.isPending} />}
        </div>
      </div>
    </Section>
  )
}

function ZoneEditor({ zone, onChange, onSave, onCancel, saving }: {
  zone: ZonePayload & { id?: number }
  onChange: (z: ZonePayload & { id?: number }) => void
  onSave: () => void
  onCancel: () => void
  saving: boolean
}) {
  const num = (k: 'x' | 'y' | 'width' | 'height', label: string) => (
    <Field label={label}>
      <TextInput type="number" min={0} max={1} step={0.005} value={zone[k]} onChange={(e) => onChange({ ...zone, [k]: Number(e.target.value) })} />
    </Field>
  )
  const outside = zone.x + zone.width > 1 || zone.y + zone.height > 1
  return (
    <div className="space-y-3 border border-signal/60 p-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Code">
          <Select value={ZONE_CODES.includes(zone.code) ? zone.code : ''} onChange={(e) => onChange({ ...zone, code: e.target.value })}>
            <option value="">Personnalisé…</option>
            {ZONE_CODES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Code (saisie libre)">
          <TextInput value={zone.code} onChange={(e) => onChange({ ...zone, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })} />
        </Field>
        <Field label="Supplément (F CFA)">
          <TextInput type="number" min={0} step={500} value={zone.extraPrice} onChange={(e) => onChange({ ...zone, extraPrice: Number(e.target.value) })} />
        </Field>
      </div>
      <LocalizedField label="Nom affiché" value={zone.name} onChange={(name) => onChange({ ...zone, name })} required />
      <div className="grid grid-cols-4 gap-3">
        {num('x', 'X (gauche)')}
        {num('y', 'Y (haut)')}
        {num('width', 'Largeur')}
        {num('height', 'Hauteur')}
      </div>
      {outside && <p className="text-xs text-signal">La zone dépasse du mockup : x + largeur et y + hauteur doivent rester ≤ 1.</p>}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="accent-[#E30613]" checked={zone.active} onChange={(e) => onChange({ ...zone, active: e.target.checked })} />
        Active
      </label>
      <div className="flex gap-2">
        <Button onClick={onSave} disabled={saving || !zone.code || !zone.name.fr || outside}>Enregistrer la zone</Button>
        <Button variant="ghost" onClick={onCancel}>Annuler</Button>
      </div>
    </div>
  )
}

const DEFAULT_DECAL = {
  front: { position: [0, 0, 0.25], scale: [1, 1.2, 0.5] },
  back: { position: [0, 0, -0.25], scale: [1, 1.2, 0.5] },
}

/** Modèle 3D (GLB) du vêtement pour la vue rotative du Studio ; sans modèle, un mannequin procédural s'affiche. */
function Model3dSection({ type }: { type: AdminGarmentType }) {
  const qc = useQueryClient()
  const model = useQuery({ queryKey: ['admin', 'model3d', type.id], queryFn: () => studioAdminApi.models.get(type.id) })
  return (
    <Section title="Modèle 3D (vue rotative)">
      {model.isPending ? <p className="text-xs text-mute">Chargement…</p> : (
        <Model3dForm key={model.data?.modelUrl ?? 'none'} type={type} initial={model.data ?? null}
          onSaved={() => void qc.invalidateQueries({ queryKey: ['admin', 'model3d', type.id] })} />
      )}
    </Section>
  )
}

function Model3dForm({ type, initial, onSaved }: { type: AdminGarmentType; initial: { modelUrl: string; fabricMaterial?: string; decal: object; cameraDistance: number } | null; onSaved: () => void }) {
  const [form, setForm] = useState({
    modelUrl: initial?.modelUrl ?? '',
    fabricMaterial: initial?.fabricMaterial ?? '',
    decal: JSON.stringify(initial?.decal ?? DEFAULT_DECAL, null, 2),
    cameraDistance: initial?.cameraDistance ?? 2.6,
  })
  const [jsonError, setJsonError] = useState<string | null>(null)
  const upload = useMutation({ mutationFn: (file: File) => adminApi.upload(file, 'MODELS'), onSuccess: (u) => setForm((f) => ({ ...f, modelUrl: u.url })) })
  const save = useMutation({
    mutationFn: () => studioAdminApi.models.put(type.id, {
      modelUrl: form.modelUrl, fabricMaterial: form.fabricMaterial || undefined,
      decal: JSON.parse(form.decal), cameraDistance: form.cameraDistance,
    }),
    onSuccess: onSaved,
  })
  const remove = useMutation({ mutationFn: () => studioAdminApi.models.remove(type.id), onSuccess: onSaved })
  const submit = () => {
    try {
      JSON.parse(form.decal)
      setJsonError(null)
      save.mutate()
    } catch {
      setJsonError('Projection : JSON invalide.')
    }
  }
  return (
    <div className="space-y-4">
      <p className="text-xs text-mute">
        Format GLB (glTF binaire, 25 Mo max). Le modèle doit être centré sur l'origine, face vers +Z, hauteur ≈ 1,2 unité
        (repère du mockup 2D). Le matériau nommé ci-dessous est teinté par la couleur choisie ; les designs sont projetés via les
        boîtes « front » et « back » (position et taille en unités du modèle).
      </p>
      {initial ? <p className="text-xs text-emerald-400">Modèle importé — le Studio l'utilise.</p> : <p className="text-xs text-mute">Aucun modèle : le Studio affiche le mannequin procédural.</p>}
      <ProblemBanner problem={upload.error ?? save.error ?? remove.error} />
      <div className="grid gap-4 md:grid-cols-[1fr_auto]">
        <Field label="Fichier GLB (URL)"><TextInput value={form.modelUrl} onChange={(e) => setForm({ ...form, modelUrl: e.target.value })} /></Field>
        <label className="flex h-10 cursor-pointer items-center self-end border border-ink-line px-3 text-xs uppercase hover:border-paper">
          {upload.isPending ? 'Envoi…' : 'Téléverser un GLB'}
          <input type="file" accept=".glb,model/gltf-binary" className="sr-only" onChange={(e) => e.target.files?.[0] && upload.mutate(e.target.files[0])} />
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Matériau du tissu (nom dans le GLB)" hint="Vide = tous les matériaux sont teintés.">
          <TextInput value={form.fabricMaterial} onChange={(e) => setForm({ ...form, fabricMaterial: e.target.value })} />
        </Field>
        <Field label="Distance de la caméra">
          <TextInput type="number" min={0.5} max={50} step={0.1} value={form.cameraDistance} onChange={(e) => setForm({ ...form, cameraDistance: Number(e.target.value) })} />
        </Field>
      </div>
      <Field label="Projection des designs (JSON)">
        <textarea value={form.decal} onChange={(e) => setForm({ ...form, decal: e.target.value })} rows={8}
          className="w-full border border-ink-line bg-ink-soft p-3 font-mono text-xs text-paper outline-none focus:border-paper" />
      </Field>
      {jsonError && <p className="text-xs text-signal">{jsonError}</p>}
      <div className="flex gap-2">
        <Button onClick={submit} disabled={!form.modelUrl || save.isPending}>Enregistrer le modèle</Button>
        {initial && <Button variant="danger" onClick={() => window.confirm('Retirer le modèle 3D ? Le mannequin procédural sera utilisé.') && remove.mutate()}>Retirer</Button>}
      </div>
    </div>
  )
}
