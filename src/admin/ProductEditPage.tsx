import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  adminApi,
  cleanI18n,
  type AdminMedia,
  type AdminProduct,
  type AdminVariant,
  type I18nText,
  type MediaView,
  type ProductPayload,
  type ProductStatus,
  type ReferenceData,
} from '@/lib/api/admin'
import { formatAmount, fr, fromMinor, toMinor } from './format'
import { Button, Field, LocalizedField, ProblemBanner, Section, Select, StatusPill, TextInput } from './ui'

export default function ProductEditPage() {
  const { id } = useParams()
  const isNew = id === 'new'
  const productId = isNew ? undefined : Number(id)
  const refs = useQuery({ queryKey: ['admin', 'refs'], queryFn: adminApi.referenceData })
  const product = useQuery({
    queryKey: ['admin', 'product', productId],
    queryFn: () => adminApi.products.get(productId!),
    enabled: productId !== undefined,
  })

  if (refs.isPending || (!isNew && product.isPending)) return <p className="text-sm text-mute">Chargement…</p>
  if (refs.isError || product.isError) return <ProblemBanner problem={refs.error ?? product.error} />

  return (
    <div className="max-w-5xl space-y-6">
      <Link to="/admin/products" className="text-xs uppercase tracking-wider text-mute hover:text-paper">
        ← Produits
      </Link>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-4xl">{product.data ? fr(product.data.name) : 'Nouveau produit'}</h1>
        {product.data && <StatusPill status={product.data.status} />}
        {product.data?.status === 'ACTIVE' && (
          <a href={`/shop/${product.data.slug}`} target="_blank" rel="noreferrer" className="text-xs text-mute underline hover:text-paper">
            Voir en boutique ↗
          </a>
        )}
      </div>
      <ProductForm key={product.data?.id ?? 'new'} product={product.data} refs={refs.data} />
      {product.data && (
        <>
          <StatusSection product={product.data} />
          <VariantsSection product={product.data} refs={refs.data} />
          <MediaSection product={product.data} refs={refs.data} />
        </>
      )}
    </div>
  )
}

/** Met à jour le cache produit avec la réponse serveur (source de vérité) et invalide la liste. */
function useProductCache() {
  const qc = useQueryClient()
  return (p: AdminProduct) => {
    qc.setQueryData(['admin', 'product', p.id], p)
    void qc.invalidateQueries({ queryKey: ['admin', 'products'] })
  }
}

function ProductForm({ product, refs }: { product?: AdminProduct; refs: ReferenceData }) {
  const navigate = useNavigate()
  const updateCache = useProductCache()
  const currency = product?.basePrice.currency ?? 'XOF'
  const [form, setForm] = useState({
    slug: product?.slug ?? '',
    name: product?.name ?? ({} as I18nText),
    description: product?.description ?? ({} as I18nText),
    composition: product?.composition ?? '',
    fabricDetails: product?.fabricDetails ?? ({} as I18nText),
    price: product ? fromMinor(product.basePrice.amount, currency) : 0,
    currency,
    exclusive: product?.exclusive ?? false,
    categoryId: product?.categoryId ?? refs.categories[0]?.id ?? 0,
    garmentTypeId: product?.garmentTypeId ?? refs.garmentTypes[0]?.id ?? 0,
    collectionIds: product?.collectionIds ?? [],
  })
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))

  const save = useMutation({
    mutationFn: () => {
      const body: ProductPayload = {
        slug: form.slug.trim() || undefined,
        name: cleanI18n(form.name) ?? {},
        description: cleanI18n(form.description),
        composition: form.composition.trim() || undefined,
        fabricDetails: cleanI18n(form.fabricDetails),
        basePrice: toMinor(form.price, form.currency),
        currency: form.currency,
        exclusive: form.exclusive,
        categoryId: form.categoryId,
        garmentTypeId: form.garmentTypeId,
        collectionIds: form.collectionIds,
      }
      return product ? adminApi.products.update(product.id, body) : adminApi.products.create(body)
    },
    onSuccess: (saved) => {
      updateCache(saved)
      if (!product) navigate(`/admin/products/${saved.id}`, { replace: true })
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }

  return (
    <form onSubmit={submit}>
      <Section
        title="Informations"
        actions={
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Enregistrement…' : product ? 'Enregistrer' : 'Créer le produit'}
          </Button>
        }
      >
        <div className="space-y-5">
          <ProblemBanner problem={save.error} />
          {save.isSuccess && <p className="text-xs text-emerald-400">Enregistré.</p>}
          <LocalizedField label="Nom" value={form.name} onChange={(v) => set('name', v)} required />
          <Field label="Slug (URL)" hint="Laisser vide à la création : généré depuis le nom français.">
            <TextInput value={form.slug} onChange={(e) => set('slug', e.target.value)} pattern="[a-z0-9]+(-[a-z0-9]+)*" />
          </Field>
          <LocalizedField label="Description" value={form.description} onChange={(v) => set('description', v)} multiline />
          <div className="grid gap-4 md:grid-cols-4">
            <Field label="Prix de base *">
              <TextInput type="number" min={0} step={form.currency === 'XOF' ? 500 : 0.01} required value={form.price} onChange={(e) => set('price', Number(e.target.value))} />
            </Field>
            <Field label="Devise">
              <Select value={form.currency} onChange={(e) => set('currency', e.target.value as 'XOF' | 'EUR')}>
                <option value="XOF">XOF (F CFA)</option>
                <option value="EUR">EUR</option>
              </Select>
            </Field>
            <Field label="Catégorie *">
              <Select value={form.categoryId} onChange={(e) => set('categoryId', Number(e.target.value))}>
                {refs.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {fr(c.name)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Type de vêtement *" hint="Détermine le guide des tailles.">
              <Select value={form.garmentTypeId} onChange={(e) => set('garmentTypeId', Number(e.target.value))}>
                {refs.garmentTypes.map((g) => (
                  <option key={g.id} value={g.id}>
                    {fr(g.name)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Composition">
            <TextInput value={form.composition} onChange={(e) => set('composition', e.target.value)} placeholder="100 % coton piqué" />
          </Field>
          <LocalizedField label="Caractéristiques du tissu" value={form.fabricDetails} onChange={(v) => set('fabricDetails', v)} multiline />
          <fieldset>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-mute">Collections</legend>
            <div className="flex flex-wrap gap-4">
              {refs.collections.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="accent-[#E30613]"
                    checked={form.collectionIds.includes(c.id)}
                    onChange={(e) =>
                      set('collectionIds', e.target.checked ? [...form.collectionIds, c.id] : form.collectionIds.filter((x) => x !== c.id))
                    }
                  />
                  {fr(c.name)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-[#E30613]" checked={form.exclusive} onChange={(e) => set('exclusive', e.target.checked)} />
            Pièce exclusive (mise en avant sur la HOME)
          </label>
        </div>
      </Section>
    </form>
  )
}

function StatusSection({ product }: { product: AdminProduct }) {
  const navigate = useNavigate()
  const updateCache = useProductCache()
  const qc = useQueryClient()
  const status = useMutation({
    mutationFn: (s: ProductStatus) => adminApi.products.setStatus(product.id, s),
    onSuccess: updateCache,
  })
  const remove = useMutation({
    mutationFn: () => adminApi.products.remove(product.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'products'] })
      navigate('/admin/products', { replace: true })
    },
  })
  return (
    <Section title="Publication">
      <ProblemBanner problem={status.error ?? remove.error} />
      <div className="mt-3 flex flex-wrap gap-3">
        {product.status !== 'ACTIVE' && (
          <Button onClick={() => status.mutate('ACTIVE')} disabled={status.isPending}>
            Mettre en ligne
          </Button>
        )}
        {product.status === 'ACTIVE' && (
          <Button variant="ghost" onClick={() => status.mutate('DRAFT')} disabled={status.isPending}>
            Repasser en brouillon
          </Button>
        )}
        {product.status !== 'ARCHIVED' && (
          <Button variant="ghost" onClick={() => status.mutate('ARCHIVED')} disabled={status.isPending}>
            Archiver
          </Button>
        )}
        <Button
          variant="danger"
          className="ml-auto"
          disabled={remove.isPending}
          onClick={() => {
            if (window.confirm('Supprimer définitivement ce produit ? (Archiver est préférable s’il a déjà été vendu.)')) remove.mutate()
          }}
        >
          Supprimer
        </Button>
      </div>
      <p className="mt-3 text-xs text-mute">La mise en ligne exige au moins une variante active.</p>
    </Section>
  )
}

function VariantsSection({ product, refs }: { product: AdminProduct; refs: ReferenceData }) {
  const updateCache = useProductCache()
  const [draft, setDraft] = useState({ colorId: refs.colors[0]?.id ?? 0, sizeId: refs.sizes[0]?.id ?? 0, stock: 0 })
  const add = useMutation({
    mutationFn: () => adminApi.products.addVariant(product.id, { colorId: draft.colorId, sizeId: draft.sizeId, stockQuantity: draft.stock }),
    onSuccess: updateCache,
  })
  return (
    <Section title={`Variantes et stock (${product.variants.length})`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-mute">
            <tr>
              <th className="py-2 pr-3" scope="col">Couleur / taille</th>
              <th className="py-2 pr-3" scope="col">SKU</th>
              <th className="py-2 pr-3" scope="col">Prix spécifique</th>
              <th className="py-2 pr-3" scope="col">Stock</th>
              <th className="py-2 pr-3" scope="col">Réservé</th>
              <th className="py-2 pr-3" scope="col">Seuil bas</th>
              <th className="py-2 pr-3" scope="col">Active</th>
              <th className="py-2" scope="col" />
            </tr>
          </thead>
          <tbody>
            {product.variants.map((v) => (
              <VariantRow key={v.id} product={product} variant={v} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-ink-line pt-5">
        <Field label="Couleur">
          <Select value={draft.colorId} onChange={(e) => setDraft({ ...draft, colorId: Number(e.target.value) })}>
            {refs.colors.map((c) => (
              <option key={c.id} value={c.id}>
                {fr(c.name)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Taille">
          <Select value={draft.sizeId} onChange={(e) => setDraft({ ...draft, sizeId: Number(e.target.value) })}>
            {refs.sizes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Stock initial">
          <TextInput type="number" min={0} value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: Number(e.target.value) })} className="w-28" />
        </Field>
        <Button onClick={() => add.mutate()} disabled={add.isPending}>
          Ajouter la variante
        </Button>
      </div>
      <div className="mt-3">
        <ProblemBanner problem={add.error} />
      </div>
    </Section>
  )
}

function VariantRow({ product, variant }: { product: AdminProduct; variant: AdminVariant }) {
  const updateCache = useProductCache()
  const currency = product.basePrice.currency
  const [row, setRow] = useState({
    sku: variant.sku,
    price: variant.priceOverride === undefined || variant.priceOverride === null ? '' : String(fromMinor(variant.priceOverride, currency)),
    stock: variant.stockQuantity,
    threshold: variant.lowStockThreshold,
    active: variant.active,
  })
  const save = useMutation({
    mutationFn: () =>
      adminApi.products.updateVariant(product.id, variant.id, {
        colorId: variant.colorId,
        sizeId: variant.sizeId,
        sku: row.sku,
        priceOverride: row.price === '' ? null : toMinor(Number(row.price), currency),
        stockQuantity: row.stock,
        lowStockThreshold: row.threshold,
        active: row.active,
      }),
    onSuccess: updateCache,
  })
  const remove = useMutation({ mutationFn: () => adminApi.products.removeVariant(product.id, variant.id), onSuccess: updateCache })
  const dirty =
    row.sku !== variant.sku ||
    row.stock !== variant.stockQuantity ||
    row.threshold !== variant.lowStockThreshold ||
    row.active !== variant.active ||
    row.price !== (variant.priceOverride == null ? '' : String(fromMinor(variant.priceOverride, currency)))

  return (
    <tr className="border-t border-ink-line align-top">
      <td className="py-2 pr-3">
        <span className="font-semibold">{variant.colorCode}</span> / {variant.sizeLabel}
        <span className={`block text-xs ${variant.stockLevel === 'IN_STOCK' ? 'text-mute' : 'text-signal'}`}>
          {variant.availableQuantity} disponible(s)
        </span>
        {(save.error || remove.error) && (
          <span className="block text-xs text-signal">
            {((save.error ?? remove.error) as { detail?: string } | null)?.detail ?? 'Erreur'}
          </span>
        )}
      </td>
      <td className="py-2 pr-3">
        <TextInput value={row.sku} onChange={(e) => setRow({ ...row, sku: e.target.value.toUpperCase() })} className="w-56" />
      </td>
      <td className="py-2 pr-3">
        <TextInput
          type="number"
          min={0}
          placeholder={formatAmount(product.basePrice.amount, currency)}
          value={row.price}
          onChange={(e) => setRow({ ...row, price: e.target.value })}
          className="w-32"
        />
      </td>
      <td className="py-2 pr-3">
        <TextInput type="number" min={variant.reservedQuantity} value={row.stock} onChange={(e) => setRow({ ...row, stock: Number(e.target.value) })} className="w-20" />
      </td>
      <td className="py-2 pr-3 tabular-nums text-mute">{variant.reservedQuantity}</td>
      <td className="py-2 pr-3">
        <TextInput type="number" min={0} value={row.threshold} onChange={(e) => setRow({ ...row, threshold: Number(e.target.value) })} className="w-16" />
      </td>
      <td className="py-2 pr-3">
        <input type="checkbox" aria-label="Variante active" className="mt-3 accent-[#E30613]" checked={row.active} onChange={(e) => setRow({ ...row, active: e.target.checked })} />
      </td>
      <td className="flex gap-2 py-2">
        <Button onClick={() => save.mutate()} disabled={!dirty || save.isPending}>
          OK
        </Button>
        <Button variant="danger" aria-label="Supprimer la variante" disabled={remove.isPending} onClick={() => window.confirm('Supprimer cette variante ?') && remove.mutate()}>
          ×
        </Button>
      </td>
    </tr>
  )
}

const VIEWS: { value: MediaView; label: string }[] = [
  { value: 'FRONT', label: 'Face' },
  { value: 'BACK', label: 'Dos' },
  { value: 'DETAIL', label: 'Détail' },
  { value: 'LIFESTYLE', label: 'Porté / ambiance' },
]

function MediaSection({ product, refs }: { product: AdminProduct; refs: ReferenceData }) {
  const updateCache = useProductCache()
  const [url, setUrl] = useState('')
  const upload = useMutation({
    mutationFn: async (files: FileList) => {
      let latest: AdminProduct | undefined
      for (const file of Array.from(files)) {
        const stored = await adminApi.upload(file, 'PRODUCTS')
        latest = await adminApi.products.addMedia(product.id, {
          url: stored.url,
          type: stored.contentType.startsWith('video/') ? 'VIDEO' : 'IMAGE',
          width: stored.width,
          height: stored.height,
          altText: { fr: fr(product.name) },
        })
      }
      return latest
    },
    onSuccess: (p) => p && updateCache(p),
  })
  const addUrl = useMutation({
    mutationFn: () => adminApi.products.addMedia(product.id, { url, altText: { fr: fr(product.name) } }),
    onSuccess: (p) => {
      updateCache(p)
      setUrl('')
    },
  })

  return (
    <Section title={`Médias (${product.media.length})`}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {product.media.map((m) => (
          <MediaCard key={m.id} product={product} media={m} refs={refs} />
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-ink-line pt-5">
        <Field label="Téléverser (JPEG, PNG, WebP, AVIF, MP4 — 10 Mo max)">
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif,video/mp4"
            disabled={upload.isPending}
            onChange={(e) => e.target.files && e.target.files.length > 0 && upload.mutate(e.target.files)}
            className="text-sm file:mr-3 file:h-10 file:border-0 file:bg-paper file:px-4 file:text-xs file:font-bold file:uppercase file:text-ink"
          />
        </Field>
        <span className="pb-3 text-xs text-mute">ou</span>
        <Field label="Ajouter par URL" className="min-w-64 flex-1">
          <TextInput value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… ou /demo/…" />
        </Field>
        <Button variant="ghost" disabled={!url.trim() || addUrl.isPending} onClick={() => addUrl.mutate()}>
          Ajouter
        </Button>
      </div>
      {upload.isPending && <p className="mt-3 text-xs text-mute">Envoi en cours…</p>}
      <div className="mt-3">
        <ProblemBanner problem={upload.error ?? addUrl.error} />
      </div>
    </Section>
  )
}

function MediaCard({ product, media, refs }: { product: AdminProduct; media: AdminMedia; refs: ReferenceData }) {
  const updateCache = useProductCache()
  const [state, setState] = useState({ view: media.view, position: media.position, alt: media.altText ?? {}, colorId: media.colorId ?? 0 })
  const save = useMutation({
    mutationFn: () =>
      adminApi.products.updateMedia(product.id, media.id, {
        url: media.url,
        type: media.type,
        view: state.view,
        position: state.position,
        altText: cleanI18n(state.alt),
        colorId: state.colorId || null,
        width: media.width,
        height: media.height,
      }),
    onSuccess: updateCache,
  })
  const remove = useMutation({ mutationFn: () => adminApi.products.removeMedia(product.id, media.id), onSuccess: updateCache })
  return (
    <div className="border border-ink-line p-3">
      <div className="aspect-[3/4] bg-ink-soft">
        {media.type === 'VIDEO' ? (
          <video src={media.url} className="h-full w-full object-cover" muted />
        ) : (
          <img src={media.url} alt={fr(media.altText)} className="h-full w-full object-cover" loading="lazy" />
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Select value={state.view} onChange={(e) => setState({ ...state, view: e.target.value as MediaView })} aria-label="Vue">
          {VIEWS.map((v) => (
            <option key={v.value} value={v.value}>
              {v.label}
            </option>
          ))}
        </Select>
        <TextInput type="number" min={0} aria-label="Ordre" value={state.position} onChange={(e) => setState({ ...state, position: Number(e.target.value) })} />
        <Select value={state.colorId} onChange={(e) => setState({ ...state, colorId: Number(e.target.value) })} aria-label="Couleur" className="col-span-2">
          <option value={0}>Toutes couleurs</option>
          {refs.colors.map((c) => (
            <option key={c.id} value={c.id}>
              {fr(c.name)}
            </option>
          ))}
        </Select>
        <TextInput placeholder="Texte alternatif FR" value={state.alt.fr ?? ''} onChange={(e) => setState({ ...state, alt: { ...state.alt, fr: e.target.value } })} className="col-span-2" />
        <TextInput placeholder="Texte alternatif EN" value={state.alt.en ?? ''} onChange={(e) => setState({ ...state, alt: { ...state.alt, en: e.target.value } })} className="col-span-2" />
      </div>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1" onClick={() => save.mutate()} disabled={save.isPending}>
          Enregistrer
        </Button>
        <Button variant="danger" onClick={() => window.confirm('Retirer ce média ?') && remove.mutate()} disabled={remove.isPending}>
          Retirer
        </Button>
      </div>
      {(save.error || remove.error) && <div className="mt-2"><ProblemBanner problem={save.error ?? remove.error} /></div>}
    </div>
  )
}
