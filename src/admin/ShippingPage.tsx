import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { cleanI18n, type I18nText } from '@/lib/api/admin'
import { salesAdminApi, type ShippingMethodAdmin, type ShippingZoneAdmin } from '@/lib/api/adminSales'
import { formatAmount, fr, fromMinor, toMinor } from './format'
import { Button, Field, LocalizedField, ProblemBanner, Section, Select, TextInput } from './ui'

const list = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean)

/** Zones et modes de livraison (RG-08) : frais, gratuité, délais, paiement à la livraison. */
export default function ShippingPage() {
  const qc = useQueryClient()
  const zones = useQuery({ queryKey: ['admin', 'shipping'], queryFn: salesAdminApi.shipping.zones })
  const [zoneForm, setZoneForm] = useState<ShippingZoneAdmin | 'new' | null>(null)
  const refresh = () => void qc.invalidateQueries({ queryKey: ['admin', 'shipping'] })
  const removeZone = useMutation({ mutationFn: (id: number) => salesAdminApi.shipping.removeZone(id), onSuccess: refresh })

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Livraison</h1>
          <p className="mt-2 text-sm text-mute">
            Pour une adresse, la première zone active qui la couvre (ordre croissant) fixe les modes proposés. Pays vide = reste du monde ; villes vides = tout le pays.
          </p>
        </div>
        {zoneForm === null && <Button onClick={() => setZoneForm('new')}>Nouvelle zone</Button>}
      </div>
      <ProblemBanner problem={zones.error ?? removeZone.error} />
      {zoneForm !== null && <ZoneForm zone={zoneForm === 'new' ? undefined : zoneForm} onDone={() => { setZoneForm(null); refresh() }} />}

      {zones.data?.map((z) => (
        <Section
          key={z.id}
          title={`${z.position} · ${fr(z.name)} (${z.code})${z.active ? '' : ' — inactive'}`}
          actions={
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setZoneForm(z)}>Modifier</Button>
              <Button variant="danger" onClick={() => window.confirm(`Supprimer la zone ${z.code} ?`) && removeZone.mutate(z.id)}>Supprimer</Button>
            </div>
          }
        >
          <p className="mb-4 text-xs text-mute">
            Pays : {z.countryCodes.length ? z.countryCodes.join(', ') : 'tous'} · Villes : {z.cities.length ? z.cities.join(', ') : 'toutes'}
          </p>
          <Methods zone={z} onChange={refresh} />
        </Section>
      ))}
    </div>
  )
}

function ZoneForm({ zone, onDone }: { zone?: ShippingZoneAdmin; onDone: () => void }) {
  const [form, setForm] = useState({
    code: zone?.code ?? '',
    name: zone?.name ?? ({} as I18nText),
    countries: zone?.countryCodes.join(', ') ?? 'BF',
    cities: zone?.cities.join(', ') ?? '',
    position: String(zone?.position ?? 0),
    active: zone?.active ?? true,
  })
  const save = useMutation({
    mutationFn: () => {
      const body = {
        code: form.code.trim().toUpperCase(),
        name: cleanI18n(form.name) ?? {},
        countryCodes: list(form.countries.toUpperCase()),
        cities: list(form.cities),
        position: Number(form.position) || 0,
        active: form.active,
      }
      return zone ? salesAdminApi.shipping.updateZone(zone.id, body) : salesAdminApi.shipping.createZone(body)
    },
    onSuccess: onDone,
  })
  return (
    <Section title={zone ? `Zone ${zone.code}` : 'Nouvelle zone'}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
        <ProblemBanner problem={save.error} />
        <LocalizedField label="Nom" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
        <div className="grid gap-4 md:grid-cols-4">
          <Field label="Code *"><TextInput required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
          <Field label="Pays (ISO, virgules)" hint="Vide = reste du monde"><TextInput value={form.countries} onChange={(e) => setForm({ ...form, countries: e.target.value })} /></Field>
          <Field label="Villes (virgules)" hint="Vide = tout le pays"><TextInput value={form.cities} onChange={(e) => setForm({ ...form, cities: e.target.value })} /></Field>
          <Field label="Ordre"><TextInput type="number" min={0} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active</label>
        <div className="flex gap-3">
          <Button type="submit" disabled={save.isPending}>Enregistrer</Button>
          <Button variant="ghost" onClick={onDone}>Annuler</Button>
        </div>
      </form>
    </Section>
  )
}

function Methods({ zone, onChange }: { zone: ShippingZoneAdmin; onChange: () => void }) {
  const [editing, setEditing] = useState<ShippingMethodAdmin | 'new' | null>(null)
  const remove = useMutation({ mutationFn: (id: number) => salesAdminApi.shipping.removeMethod(id), onSuccess: onChange })
  return (
    <div>
      <ProblemBanner problem={remove.error} />
      <ul className="divide-y divide-ink-line border-y border-ink-line text-sm">
        {zone.methods.map((m) => (
          <li key={m.id} className={`flex flex-wrap items-center gap-x-6 gap-y-1 py-3 ${m.active ? '' : 'opacity-50'}`}>
            <span className="min-w-48 font-semibold">{fr(m.name)}</span>
            <span className="tabular-nums">{formatAmount(m.fee.amount, m.fee.currency)}</span>
            <span className="text-xs text-mute">
              {m.freeAbove && `offerte dès ${formatAmount(m.freeAbove.amount, m.freeAbove.currency)} · `}
              {m.minDays}–{m.maxDays} j{m.cashOnDelivery && ' · paiement à la livraison'}
            </span>
            <span className="ml-auto whitespace-nowrap">
              <button type="button" className="text-xs uppercase tracking-wider text-mute hover:text-paper" onClick={() => setEditing(m)}>Modifier</button>
              <button type="button" className="ml-4 text-xs uppercase tracking-wider text-mute hover:text-signal" onClick={() => window.confirm('Supprimer ce mode ?') && remove.mutate(m.id)}>Supprimer</button>
            </span>
          </li>
        ))}
      </ul>
      {editing === null ? (
        <Button variant="ghost" className="mt-4" onClick={() => setEditing('new')}>+ Mode de livraison</Button>
      ) : (
        <MethodForm zone={zone} method={editing === 'new' ? undefined : editing} onDone={() => { setEditing(null); onChange() }} />
      )}
    </div>
  )
}

function MethodForm({ zone, method, onDone }: { zone: ShippingZoneAdmin; method?: ShippingMethodAdmin; onDone: () => void }) {
  const currency = method?.fee.currency ?? 'XOF'
  const [form, setForm] = useState({
    code: method?.code ?? '',
    name: method?.name ?? ({} as I18nText),
    fee: method ? String(fromMinor(method.fee.amount, currency)) : '',
    freeAbove: method?.freeAbove ? String(fromMinor(method.freeAbove.amount, currency)) : '',
    currency: currency as 'XOF' | 'EUR',
    minDays: String(method?.minDays ?? 1),
    maxDays: String(method?.maxDays ?? 3),
    cashOnDelivery: method?.cashOnDelivery ?? false,
    position: String(method?.position ?? zone.methods.length),
    active: method?.active ?? true,
  })
  const save = useMutation({
    mutationFn: () => {
      const body = {
        zoneId: zone.id,
        code: form.code.trim().toUpperCase(),
        name: cleanI18n(form.name) ?? {},
        fee: toMinor(Number(form.fee), form.currency),
        freeAbove: form.freeAbove ? toMinor(Number(form.freeAbove), form.currency) : undefined,
        currency: form.currency,
        minDays: Number(form.minDays),
        maxDays: Number(form.maxDays),
        cashOnDelivery: form.cashOnDelivery,
        position: Number(form.position) || 0,
        active: form.active,
      }
      return method ? salesAdminApi.shipping.updateMethod(method.id, body) : salesAdminApi.shipping.createMethod(body)
    },
    onSuccess: onDone,
  })
  return (
    <form className="mt-4 space-y-4 border border-ink-line bg-ink-soft/40 p-5" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <ProblemBanner problem={save.error} />
      <LocalizedField label="Nom" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
      <div className="grid gap-4 md:grid-cols-5">
        <Field label="Code *"><TextInput required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
        <Field label="Frais *"><TextInput type="number" min={0} step="any" required value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} /></Field>
        <Field label="Offerte dès"><TextInput type="number" min={0} step="any" value={form.freeAbove} onChange={(e) => setForm({ ...form, freeAbove: e.target.value })} /></Field>
        <Field label="Devise">
          <Select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as 'XOF' | 'EUR' })}>
            <option value="XOF">F CFA</option>
            <option value="EUR">Euro</option>
          </Select>
        </Field>
        <Field label="Ordre"><TextInput type="number" min={0} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></Field>
      </div>
      <div className="grid items-end gap-4 md:grid-cols-4">
        <Field label="Délai min. (jours)"><TextInput type="number" min={0} required value={form.minDays} onChange={(e) => setForm({ ...form, minDays: e.target.value })} /></Field>
        <Field label="Délai max. (jours)"><TextInput type="number" min={0} required value={form.maxDays} onChange={(e) => setForm({ ...form, maxDays: e.target.value })} /></Field>
        <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" checked={form.cashOnDelivery} onChange={(e) => setForm({ ...form, cashOnDelivery: e.target.checked })} /> Paiement à la livraison</label>
        <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Actif</label>
      </div>
      <div className="flex gap-3">
        <Button type="submit" disabled={save.isPending}>Enregistrer</Button>
        <Button variant="ghost" onClick={onDone}>Annuler</Button>
      </div>
    </form>
  )
}
