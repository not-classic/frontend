import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { adminApi, cleanI18n, type AdminCollection, type CollectionType, type I18nText } from '@/lib/api/admin'
import { fr } from './format'
import { Button, Field, LocalizedField, ProblemBanner, Section, Select, TextInput } from './ui'

const TYPES: Record<CollectionType, string> = {
  STANDARD: 'Standard',
  LIMITED_EDITION: 'Édition limitée',
  SPECIAL: 'Collection spéciale',
}

export function CollectionsListPage() {
  const collections = useQuery({ queryKey: ['admin', 'collections'], queryFn: adminApi.collections.list })
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl">Collections</h1>
        <Link to="/admin/collections/new" className="inline-flex h-10 items-center bg-signal px-4 text-xs font-bold uppercase tracking-wider">
          Nouvelle collection
        </Link>
      </div>
      <ProblemBanner problem={collections.error} />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {collections.data?.map((c) => (
          <li key={c.id}>
            <Link to={`/admin/collections/${c.id}`} className="group block border border-ink-line hover:border-paper">
              <div className="aspect-[4/3] bg-ink-soft">
                {c.coverMediaUrl && <img src={c.coverMediaUrl} alt="" className="h-full w-full object-cover" loading="lazy" />}
              </div>
              <div className="p-4">
                <p className={`text-xs font-bold uppercase tracking-wider ${c.type === 'LIMITED_EDITION' ? 'text-signal' : 'text-mute'}`}>
                  {TYPES[c.type]} {!c.active && '· inactive'} {c.featured && '· mise en avant'}
                </p>
                <p className="mt-2 font-semibold">{fr(c.name)}</p>
                <p className="text-xs text-mute">{c.productIds.length} produit(s)</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function CollectionEditPage() {
  const { id } = useParams()
  const collectionId = id === 'new' ? undefined : Number(id)
  const collection = useQuery({
    queryKey: ['admin', 'collection', collectionId],
    queryFn: () => adminApi.collections.get(collectionId!),
    enabled: collectionId !== undefined,
  })
  if (collectionId !== undefined && collection.isPending) return <p className="text-sm text-mute">Chargement…</p>
  if (collection.isError) return <ProblemBanner problem={collection.error} />
  return <CollectionForm key={collection.data?.id ?? 'new'} collection={collection.data} />
}

function CollectionForm({ collection }: { collection?: AdminCollection }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const products = useQuery({ queryKey: ['admin', 'products', 'all'], queryFn: () => adminApi.products.list({ page: 0 }) })
  const [form, setForm] = useState({
    slug: collection?.slug ?? '',
    name: collection?.name ?? ({} as I18nText),
    description: collection?.description ?? ({} as I18nText),
    type: collection?.type ?? ('STANDARD' as CollectionType),
    launchDate: collection?.launchDate ?? '',
    endDate: collection?.endDate ?? '',
    featured: collection?.featured ?? false,
    coverMediaUrl: collection?.coverMediaUrl ?? '',
    position: collection?.position ?? 0,
    active: collection?.active ?? true,
    productIds: collection?.productIds ?? [],
  })
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  const save = useMutation({
    mutationFn: () => {
      const body = {
        ...form,
        slug: form.slug.trim() || undefined,
        name: cleanI18n(form.name) ?? {},
        description: cleanI18n(form.description),
        launchDate: form.launchDate || undefined,
        endDate: form.endDate || undefined,
        coverMediaUrl: form.coverMediaUrl.trim() || undefined,
      }
      return collection ? adminApi.collections.update(collection.id, body) : adminApi.collections.create(body)
    },
    onSuccess: (saved) => {
      qc.setQueryData(['admin', 'collection', saved.id], saved)
      void qc.invalidateQueries({ queryKey: ['admin', 'collections'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'refs'] })
      if (!collection) navigate(`/admin/collections/${saved.id}`, { replace: true })
    },
  })
  const upload = useMutation({
    mutationFn: (file: File) => adminApi.upload(file, 'COLLECTIONS'),
    onSuccess: (u) => set('coverMediaUrl', u.url),
  })
  const remove = useMutation({
    mutationFn: () => adminApi.collections.remove(collection!.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'collections'] })
      navigate('/admin/collections', { replace: true })
    },
  })

  const move = (index: number, delta: number) => {
    const ids = [...form.productIds]
    const target = index + delta
    if (target < 0 || target >= ids.length) return
    ;[ids[index], ids[target]] = [ids[target]!, ids[index]!]
    set('productIds', ids)
  }
  const productName = (pid: number) => fr(products.data?.content.find((p) => p.id === pid)?.name) || `#${pid}`
  const available = products.data?.content.filter((p) => !form.productIds.includes(p.id)) ?? []

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }

  return (
    <form onSubmit={submit} className="max-w-4xl space-y-6">
      <Link to="/admin/collections" className="text-xs uppercase tracking-wider text-mute hover:text-paper">
        ← Collections
      </Link>
      <h1 className="text-4xl">{collection ? fr(collection.name) : 'Nouvelle collection'}</h1>
      <Section
        title="Collection"
        actions={
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        }
      >
        <div className="space-y-5">
          <ProblemBanner problem={save.error ?? upload.error ?? remove.error} />
          {save.isSuccess && <p className="text-xs text-emerald-400">Enregistré.</p>}
          <LocalizedField label="Nom" value={form.name} onChange={(v) => set('name', v)} required />
          <LocalizedField label="Description" value={form.description} onChange={(v) => set('description', v)} multiline />
          <div className="grid gap-4 md:grid-cols-4">
            <Field label="Type">
              <Select value={form.type} onChange={(e) => set('type', e.target.value as CollectionType)}>
                {Object.entries(TYPES).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Lancement">
              <TextInput type="date" value={form.launchDate} onChange={(e) => set('launchDate', e.target.value)} />
            </Field>
            <Field label="Fin" hint="Masquée après cette date.">
              <TextInput type="date" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} />
            </Field>
            <Field label="Ordre">
              <TextInput type="number" min={0} value={form.position} onChange={(e) => set('position', Number(e.target.value))} />
            </Field>
          </div>
          <Field label="Slug (URL)" hint="Laisser vide à la création : généré depuis le nom français.">
            <TextInput value={form.slug} onChange={(e) => set('slug', e.target.value)} pattern="[a-z0-9]+(-[a-z0-9]+)*" />
          </Field>
          <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
            <Field label="Visuel de couverture (URL)">
              <TextInput value={form.coverMediaUrl} onChange={(e) => set('coverMediaUrl', e.target.value)} />
            </Field>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              aria-label="Téléverser un visuel de couverture"
              onChange={(e) => e.target.files?.[0] && upload.mutate(e.target.files[0])}
              className="text-sm file:mr-3 file:h-10 file:border-0 file:bg-paper file:px-4 file:text-xs file:font-bold file:uppercase file:text-ink"
            />
          </div>
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="accent-[#E30613]" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} />
              Mise en avant sur la HOME
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="accent-[#E30613]" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
              Active
            </label>
          </div>
        </div>
      </Section>

      <Section title={`Produits (${form.productIds.length}) — dans l'ordre d'affichage`}>
        <ol className="space-y-2">
          {form.productIds.map((pid, i) => (
            <li key={pid} className="flex items-center gap-3 border border-ink-line px-3 py-2 text-sm">
              <span className="w-6 text-mute">{i + 1}</span>
              <span className="flex-1">{productName(pid)}</span>
              <Button variant="ghost" aria-label="Monter" onClick={() => move(i, -1)} disabled={i === 0}>
                ↑
              </Button>
              <Button variant="ghost" aria-label="Descendre" onClick={() => move(i, 1)} disabled={i === form.productIds.length - 1}>
                ↓
              </Button>
              <Button variant="danger" aria-label="Retirer" onClick={() => set('productIds', form.productIds.filter((x) => x !== pid))}>
                ×
              </Button>
            </li>
          ))}
        </ol>
        {available.length > 0 && (
          <Select
            className="mt-4 max-w-sm"
            value=""
            aria-label="Ajouter un produit"
            onChange={(e) => e.target.value && set('productIds', [...form.productIds, Number(e.target.value)])}
          >
            <option value="">+ Ajouter un produit…</option>
            {available.map((p) => (
              <option key={p.id} value={p.id}>
                {fr(p.name)}
              </option>
            ))}
          </Select>
        )}
        <p className="mt-3 text-xs text-mute">Pensez à enregistrer après avoir modifié la liste.</p>
      </Section>

      {collection && (
        <Button variant="danger" onClick={() => window.confirm('Supprimer cette collection ? Les produits ne sont pas supprimés.') && remove.mutate()}>
          Supprimer la collection
        </Button>
      )}
    </form>
  )
}
