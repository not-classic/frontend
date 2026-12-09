import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { adminApi, cleanI18n, type I18nText } from '@/lib/api/admin'
import { eventsAdminApi, type AdminEvent, type AdminTier, type EventStatus } from '@/lib/api/events'
import { ticketsAdminApi } from '@/lib/api/ticketsAdmin'
import { formatAmount, fr, fromMinor, toMinor } from './format'
import { Button, Field, LocalizedField, ProblemBanner, Section, Select, TextInput } from './ui'

const STATUS: Record<EventStatus, { label: string; className: string }> = {
  DRAFT: { label: 'Brouillon', className: 'border-mute text-mute' },
  PUBLISHED: { label: 'Publié', className: 'border-emerald-500 text-emerald-400' },
  CANCELLED: { label: 'Annulé', className: 'border-signal/60 text-signal' },
}

function StatusBadge({ status }: { status: EventStatus }) {
  const s = STATUS[status]
  return <span className={`border px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider ${s.className}`}>{s.label}</span>
}

const dateFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

/** ISO → valeur d'un <input type="datetime-local"> (heure locale du navigateur). */
function toLocalInput(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function fromLocalInput(value: string): string | undefined {
  return value ? new Date(value).toISOString() : undefined
}

/** Jauge de remplissage (vendus / capacité) avec libellé : jamais la couleur seule. */
function FillBar({ sold, capacity }: { sold: number; capacity: number }) {
  const pct = capacity > 0 ? Math.min(100, Math.round((sold / capacity) * 100)) : 0
  return (
    <div>
      <div className="h-1.5 w-full bg-ink-line" role="meter" aria-valuemin={0} aria-valuemax={capacity} aria-valuenow={sold} aria-label="Billets vendus">
        <div className="h-full rounded-r-[2px] bg-[#338ced]" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-mute">
        <span className="tabular-nums text-paper">{sold}</span> / {capacity} billets · {pct} %
      </p>
    </div>
  )
}

export function EventsListPage() {
  const events = useQuery({ queryKey: ['admin', 'events'], queryFn: eventsAdminApi.list })
  const [now] = useState(() => Date.now())
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Événements</h1>
          <p className="mt-2 text-sm text-mute">OUR EVENTS : soirées, pop-ups, lancements et leur billetterie.</p>
        </div>
        <Link to="/admin/events/new" className="inline-flex h-10 items-center bg-signal px-4 text-xs font-bold uppercase tracking-wider">
          Nouvel événement
        </Link>
      </div>
      <ProblemBanner problem={events.error} />
      {events.isPending && <p className="text-sm text-mute">Chargement…</p>}
      {events.data?.length === 0 && <p className="border border-dashed border-ink-line p-8 text-center text-sm text-mute">Aucun événement pour l'instant.</p>}
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {events.data?.map((e) => {
          const past = new Date(e.endsAt ?? e.startsAt).getTime() < now
          return (
            <li key={e.id}>
              <Link to={`/admin/events/${e.id}`} className={`group block border border-ink-line hover:border-paper ${past ? 'opacity-60' : ''}`}>
                <div className="aspect-[16/9] bg-ink-soft">
                  {e.coverImageUrl && <img src={e.coverImageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />}
                </div>
                <div className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={e.status as EventStatus} />
                    {past && <span className="text-[0.65rem] font-bold uppercase tracking-wider text-mute">Passé</span>}
                    {e.featured && <span className="text-[0.65rem] font-bold uppercase tracking-wider text-signal">À la une</span>}
                  </div>
                  <p className="font-semibold">{fr(e.title)}</p>
                  <p className="text-xs text-mute">
                    {dateFmt.format(new Date(e.startsAt))} · {e.venueName}, {e.city}
                  </p>
                  <FillBar sold={e.ticketsSold} capacity={e.capacity} />
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function EventEditPage() {
  const { id } = useParams()
  const eventId = id === 'new' ? undefined : Number(id)
  const event = useQuery({
    queryKey: ['admin', 'event', eventId],
    queryFn: () => eventsAdminApi.get(eventId!),
    enabled: eventId !== undefined,
  })
  if (eventId !== undefined && event.isPending) return <p className="text-sm text-mute">Chargement…</p>
  if (event.isError) return <ProblemBanner problem={event.error} />
  return <EventForm key={event.data?.id ?? 'new'} event={event.data} />
}

function EventForm({ event }: { event?: AdminEvent }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [form, setForm] = useState({
    slug: event?.slug ?? '',
    title: event?.title ?? ({} as I18nText),
    subtitle: event?.subtitle ?? ({} as I18nText),
    description: event?.description ?? ({} as I18nText),
    venueName: event?.venueName ?? '',
    address: event?.address ?? '',
    city: event?.city ?? 'Ouagadougou',
    countryCode: event?.countryCode ?? 'BF',
    startsAt: toLocalInput(event?.startsAt),
    endsAt: toLocalInput(event?.endsAt),
    coverImageUrl: event?.coverImageUrl ?? '',
    status: (event?.status ?? 'DRAFT') as EventStatus,
    featured: event?.featured ?? false,
  })
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  const onSaved = (saved: AdminEvent) => {
    qc.setQueryData(['admin', 'event', saved.id], saved)
    void qc.invalidateQueries({ queryKey: ['admin', 'events'] })
    void qc.invalidateQueries({ queryKey: ['events'] })
    void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
  }

  const save = useMutation({
    mutationFn: () => {
      const body = {
        slug: form.slug.trim() || undefined,
        title: cleanI18n(form.title) ?? {},
        subtitle: cleanI18n(form.subtitle),
        description: cleanI18n(form.description),
        venueName: form.venueName,
        address: form.address.trim() || undefined,
        city: form.city,
        countryCode: form.countryCode.toUpperCase(),
        startsAt: fromLocalInput(form.startsAt)!,
        endsAt: fromLocalInput(form.endsAt),
        coverImageUrl: form.coverImageUrl.trim() || undefined,
        status: form.status,
        featured: form.featured,
      }
      return event ? eventsAdminApi.update(event.id, body) : eventsAdminApi.create(body)
    },
    onSuccess: (saved) => {
      onSaved(saved)
      if (!event) navigate(`/admin/events/${saved.id}`, { replace: true })
    },
  })
  const upload = useMutation({
    mutationFn: (file: File) => adminApi.upload(file, 'CONTENT'),
    onSuccess: (u) => set('coverImageUrl', u.url),
  })
  const remove = useMutation({
    mutationFn: () => eventsAdminApi.remove(event!.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'events'] })
      navigate('/admin/events', { replace: true })
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }

  return (
    <div className="max-w-5xl space-y-6">
      <Link to="/admin/events" className="text-xs uppercase tracking-wider text-mute hover:text-paper">
        ← Événements
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl">{event ? fr(event.title) : 'Nouvel événement'}</h1>
        {event && event.status !== 'DRAFT' && (
          <a href={`/events/${event.slug}`} target="_blank" rel="noreferrer" className="text-xs uppercase tracking-wider text-mute hover:text-paper">
            Voir la page ↗
          </a>
        )}
      </div>

      {event && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Billets vendus" value={String(event.ticketsSold)} />
          <Stat label="Capacité" value={String(event.capacity)} />
          <Stat
            label="Recette billetterie"
            value={formatAmount(event.tiers.reduce((s, t) => s + t.soldQuantity * t.price.amount, 0), event.tiers[0]?.price.currency ?? 'XOF')}
          />
        </div>
      )}

      <form onSubmit={submit}>
        <Section
          title="Événement"
          actions={
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          }
        >
          <div className="space-y-5">
            <ProblemBanner problem={save.error ?? upload.error ?? remove.error} />
            {save.isSuccess && <p className="text-xs text-emerald-400">Enregistré.</p>}
            <LocalizedField label="Titre" value={form.title} onChange={(v) => set('title', v)} required />
            <LocalizedField label="Accroche" value={form.subtitle} onChange={(v) => set('subtitle', v)} />
            <LocalizedField label="Description" value={form.description} onChange={(v) => set('description', v)} multiline />
            <div className="grid gap-4 md:grid-cols-4">
              <Field label="Début *">
                <TextInput type="datetime-local" required value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
              </Field>
              <Field label="Fin">
                <TextInput type="datetime-local" value={form.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
              </Field>
              <Field label="Statut">
                <Select value={form.status} onChange={(e) => set('status', e.target.value as EventStatus)}>
                  {Object.entries(STATUS).map(([v, s]) => (
                    <option key={v} value={v}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Slug" hint="Généré depuis le titre si vide">
                <TextInput value={form.slug} onChange={(e) => set('slug', e.target.value)} placeholder="not-classic-night" />
              </Field>
            </div>
            <div className="grid gap-4 md:grid-cols-4">
              <Field label="Lieu *" className="md:col-span-2">
                <TextInput required value={form.venueName} onChange={(e) => set('venueName', e.target.value)} />
              </Field>
              <Field label="Ville *">
                <TextInput required value={form.city} onChange={(e) => set('city', e.target.value)} />
              </Field>
              <Field label="Pays (ISO)">
                <TextInput maxLength={2} value={form.countryCode} onChange={(e) => set('countryCode', e.target.value.toUpperCase())} />
              </Field>
            </div>
            <Field label="Adresse">
              <TextInput value={form.address} onChange={(e) => set('address', e.target.value)} />
            </Field>
            <div className="grid items-end gap-4 md:grid-cols-[1fr_auto_auto]">
              <Field label="Visuel (URL)">
                <TextInput value={form.coverImageUrl} onChange={(e) => set('coverImageUrl', e.target.value)} />
              </Field>
              <label className="inline-flex h-10 cursor-pointer items-center border border-ink-line px-4 text-xs font-bold uppercase tracking-wider hover:border-paper">
                {upload.isPending ? 'Envoi…' : 'Téléverser'}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && upload.mutate(e.target.files[0])} />
              </label>
              <label className="flex h-10 items-center gap-2 text-sm">
                <input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} />À la une
              </label>
            </div>
            {form.coverImageUrl && <img src={form.coverImageUrl} alt="" className="aspect-[16/7] w-full object-cover opacity-80" />}
          </div>
        </Section>
      </form>

      {event && <IssuedTickets eventId={event.id} />}

      {event ? (
        <TiersSection event={event} onSaved={onSaved} />
      ) : (
        <p className="text-sm text-mute">Enregistre l'événement pour ajouter ses catégories de billets.</p>
      )}

      {event && (
        <Section title="Zone sensible">
          <p className="mb-4 text-sm text-mute">
            La suppression est refusée si des billets ont été vendus : passe alors l'événement au statut « Annulé ».
          </p>
          <Button variant="danger" disabled={remove.isPending} onClick={() => window.confirm('Supprimer définitivement cet événement ?') && remove.mutate()}>
            Supprimer l'événement
          </Button>
        </Section>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-ink-line p-4">
      <p className="text-[0.65rem] font-bold uppercase tracking-wider text-mute">{label}</p>
      <p className="mt-2 font-display text-3xl tabular-nums">{value}</p>
    </div>
  )
}

const EMPTY_TIER = {
  name: {} as I18nText,
  description: {} as I18nText,
  price: '',
  quantity: '100',
  maxPerOrder: '10',
  salesStart: '',
  salesEnd: '',
  includedProductId: '',
  position: '0',
  active: true,
}
type TierForm = typeof EMPTY_TIER

function tierToForm(t: AdminTier): TierForm {
  return {
    name: t.name,
    description: t.description ?? {},
    price: String(fromMinor(t.price.amount, t.price.currency)),
    quantity: String(t.quantity),
    maxPerOrder: String(t.maxPerOrder),
    salesStart: toLocalInput(t.salesStart),
    salesEnd: toLocalInput(t.salesEnd),
    includedProductId: t.includedProductId ? String(t.includedProductId) : '',
    position: String(t.position),
    active: t.active,
  }
}

/** Catégories de billets : prix, jauge, fenêtre de vente, article NOT CLASSIC inclus. */
function TiersSection({ event, onSaved }: { event: AdminEvent; onSaved: (e: AdminEvent) => void }) {
  const products = useQuery({ queryKey: ['admin', 'products', 'all'], queryFn: () => adminApi.products.list({ page: 0 }) })
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<TierForm>(EMPTY_TIER)
  const set = <K extends keyof TierForm>(k: K, v: TierForm[K]) => setForm((f) => ({ ...f, [k]: v }))
  const productName = (pid?: number) => (pid ? fr(products.data?.content.find((p) => p.id === pid)?.name) || `#${pid}` : null)

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: cleanI18n(form.name) ?? {},
        description: cleanI18n(form.description),
        price: toMinor(Number(form.price), 'XOF'),
        quantity: Number(form.quantity),
        maxPerOrder: Number(form.maxPerOrder) || undefined,
        salesStart: fromLocalInput(form.salesStart),
        salesEnd: fromLocalInput(form.salesEnd),
        includedProductId: form.includedProductId ? Number(form.includedProductId) : undefined,
        position: Number(form.position) || 0,
        active: form.active,
      }
      return editing === 'new' ? eventsAdminApi.addTier(event.id, body) : eventsAdminApi.updateTier(event.id, editing as number, body)
    },
    onSuccess: (saved) => {
      onSaved(saved)
      setEditing(null)
    },
  })
  const remove = useMutation({
    mutationFn: (tierId: number) => eventsAdminApi.removeTier(event.id, tierId),
    onSuccess: onSaved,
  })

  const startEdit = (target: AdminTier | 'new') => {
    save.reset()
    setForm(target === 'new' ? { ...EMPTY_TIER, position: String(event.tiers.length) } : tierToForm(target))
    setEditing(target === 'new' ? 'new' : target.id)
  }

  return (
    <Section
      title={`Billetterie (${event.tiers.length} catégorie${event.tiers.length > 1 ? 's' : ''})`}
      actions={
        editing === null && (
          <Button variant="ghost" onClick={() => startEdit('new')}>
            + Catégorie de billets
          </Button>
        )
      }
    >
      <ProblemBanner problem={remove.error} />
      {event.tiers.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-[0.65rem] uppercase tracking-wider text-mute">
              <tr className="border-b border-ink-line">
                <th className="py-2 pr-4 font-bold">Catégorie</th>
                <th className="py-2 pr-4 font-bold">Article inclus</th>
                <th className="py-2 pr-4 text-right font-bold">Prix</th>
                <th className="w-48 py-2 pr-4 font-bold">Ventes</th>
                <th className="py-2 font-bold" />
              </tr>
            </thead>
            <tbody>
              {event.tiers.map((t) => (
                <tr key={t.id} className={`border-b border-ink-line align-top ${t.active ? '' : 'opacity-50'}`}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold">{fr(t.name)}</p>
                    <p className="text-xs text-mute">
                      max {t.maxPerOrder}/commande{!t.active && ' · désactivée'}
                      {t.salesStart && ` · vente dès le ${dateFmt.format(new Date(t.salesStart))}`}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-mute">{productName(t.includedProductId) ?? '—'}</td>
                  <td className="py-3 pr-4 text-right tabular-nums">{formatAmount(t.price.amount, t.price.currency)}</td>
                  <td className="py-3 pr-4">
                    <FillBar sold={t.soldQuantity} capacity={t.quantity} />
                    {t.reservedQuantity > 0 && <p className="text-xs text-mute">{t.reservedQuantity} réservé(s)</p>}
                  </td>
                  <td className="whitespace-nowrap py-3 text-right">
                    <button type="button" className="text-xs uppercase tracking-wider text-mute hover:text-paper" onClick={() => startEdit(t)}>
                      Modifier
                    </button>
                    <button
                      type="button"
                      className="ml-4 text-xs uppercase tracking-wider text-mute hover:text-signal"
                      onClick={() => window.confirm('Supprimer cette catégorie ?') && remove.mutate(t.id)}
                    >
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing !== null && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
          className="mt-6 space-y-5 border border-ink-line bg-ink-soft/40 p-5"
        >
          <p className="text-sm font-bold">{editing === 'new' ? 'Nouvelle catégorie' : 'Modifier la catégorie'}</p>
          <ProblemBanner problem={save.error} />
          <LocalizedField label="Nom" value={form.name} onChange={(v) => set('name', v)} required />
          <LocalizedField label="Description" value={form.description} onChange={(v) => set('description', v)} />
          <div className="grid gap-4 md:grid-cols-4">
            <Field label="Prix (F CFA) *">
              <TextInput type="number" min={0} required value={form.price} onChange={(e) => set('price', e.target.value)} />
            </Field>
            <Field label="Nombre de billets *">
              <TextInput type="number" min={1} required value={form.quantity} onChange={(e) => set('quantity', e.target.value)} />
            </Field>
            <Field label="Max par commande">
              <TextInput type="number" min={1} max={50} value={form.maxPerOrder} onChange={(e) => set('maxPerOrder', e.target.value)} />
            </Field>
            <Field label="Ordre">
              <TextInput type="number" min={0} value={form.position} onChange={(e) => set('position', e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Article NOT CLASSIC inclus" hint="Le client choisit sa taille à l'achat">
              <Select value={form.includedProductId} onChange={(e) => set('includedProductId', e.target.value)}>
                <option value="">Aucun (entrée seule)</option>
                {products.data?.content.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fr(p.name)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Ouverture des ventes">
              <TextInput type="datetime-local" value={form.salesStart} onChange={(e) => set('salesStart', e.target.value)} />
            </Field>
            <Field label="Clôture des ventes">
              <TextInput type="datetime-local" value={form.salesEnd} onChange={(e) => set('salesEnd', e.target.value)} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
            Catégorie active (visible et en vente)
          </label>
          <div className="flex gap-3">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Enregistrement…' : 'Enregistrer la catégorie'}
            </Button>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Annuler
            </Button>
          </div>
        </form>
      )}
    </Section>
  )
}

const TICKET_STATUS = { RESERVED: 'Réservé (non payé)', VALID: 'Valide', USED: 'Utilisé', CANCELLED: 'Annulé' } as const

/** Billets émis pour l'événement : titulaire, catégorie, état, entrée. Le contrôle se fait dans « Contrôle billets ». */
function IssuedTickets({ eventId }: { eventId: number }) {
  const list = useQuery({ queryKey: ['admin', 'event', eventId, 'tickets'], queryFn: () => ticketsAdminApi.forEvent(eventId) })
  const [q, setQ] = useState('')
  const rows = (list.data ?? []).filter((t) => !q || `${t.code} ${t.holderName}`.toLowerCase().includes(q.toLowerCase()))
  const used = list.data?.filter((t) => t.status === 'USED').length ?? 0
  return (
    <Section
      title={`Billets émis (${list.data?.length ?? 0}) · ${used} entrée(s)`}
      actions={
        <Link to="/admin/tickets" className="inline-flex h-10 items-center bg-signal px-4 text-xs font-bold uppercase tracking-wider">
          Contrôler à l’entrée
        </Link>
      }
    >
      <ProblemBanner problem={list.error} />
      {list.data && list.data.length === 0 ? (
        <p className="text-sm text-mute">Aucun billet émis pour l’instant (ils le sont au paiement confirmé).</p>
      ) : (
        <>
          <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un identifiant ou un nom" aria-label="Rechercher" className="mb-4 max-w-sm" />
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-ink text-[0.65rem] uppercase tracking-wider text-mute">
                <tr className="border-b border-ink-line">
                  <th className="py-2 pr-4 font-bold">Identifiant</th>
                  <th className="py-2 pr-4 font-bold">Titulaire</th>
                  <th className="py-2 pr-4 font-bold">Catégorie</th>
                  <th className="py-2 pr-4 font-bold">Article</th>
                  <th className="py-2 font-bold">État</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.code} className="border-b border-ink-line">
                    <td className="py-2 pr-4 font-mono">{t.code}</td>
                    <td className="py-2 pr-4">{t.holderName}</td>
                    <td className="py-2 pr-4 text-mute">{t.tierName}</td>
                    <td className="py-2 pr-4 text-mute">{t.includedItem ?? '—'}</td>
                    <td className={`py-2 text-xs font-bold uppercase tracking-wider ${t.status === 'VALID' ? 'text-emerald-400' : t.status === 'USED' ? 'text-paper' : 'text-signal'}`}>
                      {TICKET_STATUS[t.status]}
                      {t.checkedInAt && <span className="block font-normal normal-case tracking-normal text-mute">{dateFmt.format(new Date(t.checkedInAt))}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Section>
  )
}
