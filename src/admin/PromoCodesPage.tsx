import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { salesAdminApi, type PromoCode, type PromoPayload } from '@/lib/api/adminSales'
import { formatAmount, fromMinor, toMinor } from './format'
import { Button, Field, ProblemBanner, Section, Select, TextInput } from './ui'

const toLocalInput = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : undefined)

const EMPTY = { code: '', type: 'PERCENTAGE' as PromoCode['type'], value: '', currency: 'XOF' as 'XOF' | 'EUR', minOrder: '', validFrom: '', validUntil: '', maxUses: '', active: true }
type Form = typeof EMPTY

/** Codes promo (EF-41, RG-09). */
export default function PromoCodesPage() {
  const qc = useQueryClient()
  const promos = useQuery({ queryKey: ['admin', 'promos'], queryFn: salesAdminApi.promos.list })
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  const save = useMutation({
    mutationFn: () => {
      const body: PromoPayload = {
        code: form.code.trim(),
        type: form.type,
        value: Number(form.value),
        currency: form.type === 'FIXED_AMOUNT' || form.minOrder ? form.currency : undefined,
        minOrderAmount: form.minOrder ? toMinor(Number(form.minOrder), form.currency) : undefined,
        validFrom: fromLocalInput(form.validFrom),
        validUntil: fromLocalInput(form.validUntil),
        maxUses: form.maxUses ? Number(form.maxUses) : undefined,
        active: form.active,
      }
      return editing === 'new' ? salesAdminApi.promos.create(body) : salesAdminApi.promos.update(editing as number, body)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'promos'] })
      setEditing(null)
    },
  })
  const remove = useMutation({
    mutationFn: (id: number) => salesAdminApi.promos.remove(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'promos'] }),
  })

  const start = (p: PromoCode | 'new') => {
    save.reset()
    if (p === 'new') {
      setForm(EMPTY)
      setEditing('new')
      return
    }
    const currency = p.currency ?? 'XOF'
    setForm({
      code: p.code,
      type: p.type,
      value: String(p.value),
      currency,
      minOrder: p.minOrderAmount != null ? String(fromMinor(p.minOrderAmount, currency)) : '',
      validFrom: toLocalInput(p.validFrom),
      validUntil: toLocalInput(p.validUntil),
      maxUses: p.maxUses ? String(p.maxUses) : '',
      active: p.active,
    })
    setEditing(p.id)
  }

  const now = new Date().toISOString()
  const state = (p: PromoCode) =>
    !p.active ? 'Inactif'
      : p.validUntil && p.validUntil <= now ? 'Expiré'
        : p.validFrom && p.validFrom > now ? 'À venir'
          : p.maxUses && p.usedCount >= p.maxUses ? 'Épuisé'
            : 'Actif'

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Codes promo</h1>
          <p className="mt-2 text-sm text-mute">Une utilisation est comptée quand le paiement est confirmé.</p>
        </div>
        {editing === null && <Button onClick={() => start('new')}>Nouveau code</Button>}
      </div>
      <ProblemBanner problem={promos.error ?? remove.error} />

      {editing !== null && (
        <Section title={editing === 'new' ? 'Nouveau code' : `Modifier ${form.code}`}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              save.mutate()
            }}
          >
            <ProblemBanner problem={save.error} />
            <div className="grid gap-4 md:grid-cols-4">
              <Field label="Code *">
                <TextInput required value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} placeholder="MINDSET10" />
              </Field>
              <Field label="Type">
                <Select value={form.type} onChange={(e) => set('type', e.target.value as Form['type'])}>
                  <option value="PERCENTAGE">Pourcentage</option>
                  <option value="FIXED_AMOUNT">Montant fixe</option>
                </Select>
              </Field>
              <Field label={form.type === 'PERCENTAGE' ? 'Remise (%) *' : 'Montant *'}>
                <TextInput type="number" required min={0} step="any" max={form.type === 'PERCENTAGE' ? 100 : undefined} value={form.value} onChange={(e) => set('value', e.target.value)} />
              </Field>
              <Field label="Devise">
                <Select value={form.currency} onChange={(e) => set('currency', e.target.value as Form['currency'])}>
                  <option value="XOF">F CFA</option>
                  <option value="EUR">Euro</option>
                </Select>
              </Field>
            </div>
            <div className="grid gap-4 md:grid-cols-4">
              <Field label="Commande minimum">
                <TextInput type="number" min={0} value={form.minOrder} onChange={(e) => set('minOrder', e.target.value)} />
              </Field>
              <Field label="Utilisations max.">
                <TextInput type="number" min={1} value={form.maxUses} onChange={(e) => set('maxUses', e.target.value)} />
              </Field>
              <Field label="Début">
                <TextInput type="datetime-local" value={form.validFrom} onChange={(e) => set('validFrom', e.target.value)} />
              </Field>
              <Field label="Fin">
                <TextInput type="datetime-local" value={form.validUntil} onChange={(e) => set('validUntil', e.target.value)} />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} /> Actif
            </label>
            <div className="flex gap-3">
              <Button type="submit" disabled={save.isPending}>Enregistrer</Button>
              <Button variant="ghost" onClick={() => setEditing(null)}>Annuler</Button>
            </div>
          </form>
        </Section>
      )}

      <div className="overflow-x-auto border border-ink-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-ink-soft text-[0.65rem] uppercase tracking-wider text-mute">
            <tr>
              <th className="px-4 py-3 font-bold">Code</th>
              <th className="px-4 py-3 font-bold">Remise</th>
              <th className="px-4 py-3 font-bold">Conditions</th>
              <th className="px-4 py-3 font-bold">Utilisations</th>
              <th className="px-4 py-3 font-bold">État</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {promos.data?.map((p) => (
              <tr key={p.id} className="border-t border-ink-line">
                <td className="px-4 py-3 font-mono font-semibold">{p.code}</td>
                <td className="px-4 py-3">{p.type === 'PERCENTAGE' ? `${p.value} %` : formatAmount(toMinor(p.value, p.currency ?? 'XOF'), p.currency ?? 'XOF')}</td>
                <td className="px-4 py-3 text-xs text-mute">
                  {p.minOrderAmount != null && `Dès ${formatAmount(p.minOrderAmount, p.currency ?? 'XOF')}`}
                  {p.validUntil && ` · jusqu'au ${new Date(p.validUntil).toLocaleDateString('fr-FR')}`}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {p.usedCount}
                  {p.maxUses ? ` / ${p.maxUses}` : ''}
                </td>
                <td className="px-4 py-3 text-xs font-bold uppercase tracking-wider">{state(p)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <button type="button" className="text-xs uppercase tracking-wider text-mute hover:text-paper" onClick={() => start(p)}>
                    Modifier
                  </button>
                  {p.usedCount === 0 && (
                    <button
                      type="button"
                      className="ml-4 text-xs uppercase tracking-wider text-mute hover:text-signal"
                      onClick={() => window.confirm(`Supprimer ${p.code} ?`) && remove.mutate(p.id)}
                    >
                      Supprimer
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {promos.data?.length === 0 && <p className="p-8 text-center text-sm text-mute">Aucun code promo.</p>}
      </div>
    </div>
  )
}
