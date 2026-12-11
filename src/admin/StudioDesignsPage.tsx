import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { adminApi, cleanI18n, studioAdminApi, type AdminDesign, type AdminZone, type DesignPayload, type DesignStatus } from '@/lib/api/admin'
import { formatAmount, fr } from './format'
import { Button, Field, LocalizedField, ProblemBanner, Section, Select, TextInput } from './ui'

const STATUS: Record<DesignStatus, string> = { DRAFT: 'Brouillon', ACTIVE: 'En ligne', ARCHIVED: 'Archivé' }

/** Studio — bibliothèque de designs (EF-17, EF-37) : fichier, étiquettes, premium, zones compatibles (RG-03). */
export default function StudioDesignsPage() {
  const designs = useQuery({ queryKey: ['admin', 'designs'], queryFn: studioAdminApi.designs.list })
  const [editing, setEditing] = useState<AdminDesign | 'new' | undefined>()

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl">Studio — designs</h1>
        <Button onClick={() => setEditing('new')}>Nouveau design</Button>
      </div>
      <p className="max-w-2xl text-sm text-mute">
        Utilisez des PNG à fond transparent, recadrés au plus près du motif. Un design n'est proposé que sur ses zones compatibles ;
        le supplément n'est facturé que s'il est « premium ».
      </p>
      <ProblemBanner problem={designs.error} />
      {editing && <DesignForm key={editing === 'new' ? 'new' : editing.id} design={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {designs.data?.map((d) => (
          <button key={d.id} type="button" onClick={() => setEditing(d)} className="border border-ink-line p-3 text-left hover:border-paper">
            <span className="flex aspect-square items-center justify-center bg-[repeating-conic-gradient(#555_0_25%,#777_0_50%)] bg-[length:16px_16px] p-3">
              <img src={d.thumbnailUrl} alt="" className="max-h-full max-w-full object-contain" loading="lazy" />
            </span>
            <span className="mt-2 block font-semibold">{fr(d.name)}</span>
            <span className={`block text-xs ${d.status === 'ACTIVE' ? 'text-emerald-400' : 'text-mute'}`}>
              {STATUS[d.status]} · {d.zoneIds.length} zone(s){d.premium && ` · premium +${formatAmount(d.extraPrice.amount, d.extraPrice.currency)}`}
            </span>
            <span className="block truncate text-xs text-mute">{d.tags.join(', ')}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function DesignForm({ design, onClose }: { design?: AdminDesign; onClose: () => void }) {
  const qc = useQueryClient()
  const types = useQuery({ queryKey: ['admin', 'garment-types'], queryFn: studioAdminApi.garmentTypes.list })
  const zoneQueries = useQueries({
    queries: (types.data ?? []).map((g) => ({ queryKey: ['admin', 'zones', g.id], queryFn: () => studioAdminApi.zones.list(g.id) })),
  })
  const [form, setForm] = useState<DesignPayload>({
    name: design?.name ?? {},
    fileUrl: design?.fileUrl ?? '',
    thumbnailUrl: design?.thumbnailUrl ?? '',
    tags: design?.tags ?? [],
    premium: design?.premium ?? false,
    extraPrice: design?.extraPrice.amount ?? 0,
    status: design?.status ?? 'DRAFT',
    widthPx: design?.widthPx,
    heightPx: design?.heightPx,
    zoneIds: design?.zoneIds ?? [],
  })
  const [tagsText, setTagsText] = useState(form.tags.join(', '))
  const refresh = () => void qc.invalidateQueries({ queryKey: ['admin', 'designs'] })
  const save = useMutation({
    mutationFn: () => {
      const tags = tagsText.split(',').map((t) => t.trim().toLowerCase().replace(/[^a-z0-9-]/g, '')).filter(Boolean)
      const body = { ...form, name: cleanI18n(form.name) ?? {}, tags, thumbnailUrl: form.thumbnailUrl || form.fileUrl }
      return design ? studioAdminApi.designs.update(design.id, body) : studioAdminApi.designs.create(body)
    },
    onSuccess: () => {
      refresh()
      onClose()
    },
  })
  const remove = useMutation({
    mutationFn: () => studioAdminApi.designs.remove(design!.id),
    onSuccess: () => {
      refresh()
      onClose()
    },
  })
  const upload = useMutation({
    mutationFn: (file: File) => adminApi.upload(file, 'DESIGNS'),
    onSuccess: (u) => setForm((f) => ({ ...f, fileUrl: u.url, thumbnailUrl: u.url, widthPx: u.width ?? f.widthPx, heightPx: u.height ?? f.heightPx })),
  })
  const toggleZone = (id: number, on: boolean) =>
    setForm((f) => ({ ...f, zoneIds: on ? [...f.zoneIds, id] : f.zoneIds.filter((z) => z !== id) }))

  return (
    <Section
      title={design ? `Modifier « ${fr(design.name)} »` : 'Nouveau design'}
      actions={
        <div className="flex gap-2">
          <Button onClick={() => save.mutate()} disabled={save.isPending || !form.name.fr?.trim() || !form.fileUrl}>Enregistrer</Button>
          <Button variant="ghost" onClick={onClose}>Fermer</Button>
        </div>
      }
    >
      <div className="grid gap-6 md:grid-cols-[200px_1fr]">
        <div>
          <div className="flex aspect-square items-center justify-center bg-[repeating-conic-gradient(#555_0_25%,#777_0_50%)] bg-[length:16px_16px] p-3">
            {form.fileUrl && <img src={form.fileUrl} alt="" className="max-h-full max-w-full object-contain" />}
          </div>
          <label className="mt-3 flex h-10 cursor-pointer items-center justify-center border border-ink-line text-xs font-bold uppercase hover:border-paper">
            {upload.isPending ? 'Envoi…' : 'Téléverser un PNG'}
            <input type="file" accept="image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload.mutate(e.target.files[0])} />
          </label>
          {form.widthPx && form.heightPx && <p className="mt-2 text-xs text-mute">{form.widthPx} × {form.heightPx} px</p>}
        </div>
        <div className="space-y-4">
          <ProblemBanner problem={save.error ?? upload.error ?? remove.error} />
          <LocalizedField label="Nom" value={form.name} onChange={(name) => setForm({ ...form, name })} required />
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Statut">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as DesignStatus })}>
                {Object.entries(STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </Field>
            <Field label="Fichier (URL)"><TextInput value={form.fileUrl} onChange={(e) => setForm({ ...form, fileUrl: e.target.value })} /></Field>
            <Field label="Étiquettes" hint="Séparées par des virgules : logo, typo, exclusif…">
              <TextInput value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Largeur px"><TextInput type="number" min={1} value={form.widthPx ?? ''} onChange={(e) => setForm({ ...form, widthPx: Number(e.target.value) || undefined })} /></Field>
              <Field label="Hauteur px"><TextInput type="number" min={1} value={form.heightPx ?? ''} onChange={(e) => setForm({ ...form, heightPx: Number(e.target.value) || undefined })} /></Field>
            </div>
            <div className="flex items-end gap-4">
              <label className="flex h-10 items-center gap-2 text-sm">
                <input type="checkbox" className="accent-[#E30613]" checked={form.premium} onChange={(e) => setForm({ ...form, premium: e.target.checked })} />
                Premium
              </label>
              <Field label="Supplément (F CFA)" className="flex-1">
                <TextInput type="number" min={0} step={500} disabled={!form.premium} value={form.extraPrice} onChange={(e) => setForm({ ...form, extraPrice: Number(e.target.value) })} />
              </Field>
            </div>
          </div>
          <fieldset>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-mute">Zones compatibles</legend>
            <div className="grid gap-3 md:grid-cols-3">
              {types.data?.map((g, i) => (
                <div key={g.id} className="border border-ink-line p-3">
                  <p className="mb-2 text-sm font-semibold">{fr(g.name)}</p>
                  {(zoneQueries[i]?.data ?? []).map((z: AdminZone) => (
                    <label key={z.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" className="accent-[#E30613]" checked={form.zoneIds.includes(z.id)} onChange={(e) => toggleZone(z.id, e.target.checked)} />
                      {fr(z.name)} <span className="text-xs text-mute">{z.code}</span>
                    </label>
                  ))}
                  {zoneQueries[i]?.data?.length === 0 && <p className="text-xs text-mute">Aucune zone</p>}
                </div>
              ))}
            </div>
          </fieldset>
          {design && (
            <Button variant="danger" onClick={() => window.confirm('Supprimer ce design ? (Archiver s’il a déjà été utilisé.)') && remove.mutate()}>
              Supprimer
            </Button>
          )}
        </div>
      </div>
    </Section>
  )
}
