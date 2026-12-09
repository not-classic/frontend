import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import type { OrderStatus } from '@/lib/api/checkout'
import { salesAdminApi, type AdminOrderDetail } from '@/lib/api/adminSales'
import { formatAmount } from './format'
import { Button, Field, ProblemBanner, Section, Select, TextInput } from './ui'

const ORDER_STATUS: Record<OrderStatus, { label: string; className: string }> = {
  EN_ATTENTE_PAIEMENT: { label: 'En attente de paiement', className: 'border-amber-400/70 text-amber-300' },
  PAYEE: { label: 'Payée', className: 'border-emerald-500 text-emerald-400' },
  CONFIRMEE: { label: 'Confirmée — à encaisser', className: 'border-amber-400/70 text-amber-300' },
  EN_PRODUCTION: { label: 'En production', className: 'border-sky-400 text-sky-300' },
  PRETE: { label: 'Prête', className: 'border-sky-400 text-sky-300' },
  EXPEDIEE: { label: 'Expédiée', className: 'border-paper text-paper' },
  LIVREE: { label: 'Livrée', className: 'border-paper text-paper' },
  ANNULEE: { label: 'Annulée', className: 'border-ink-line text-mute' },
  REMBOURSEE: { label: 'Remboursée', className: 'border-signal/60 text-signal' },
}

/** Libellé + couleur : jamais la couleur seule. Une commande de billets confirmée est une réservation à payer. */
export function OrderStatusBadge({ status, kind }: { status: OrderStatus; kind?: string }) {
  const s = kind === 'TICKETS' && status === 'CONFIRMEE' ? { label: 'Réservée — paiement à valider', className: ORDER_STATUS.CONFIRMEE.className } : ORDER_STATUS[status]
  return <span className={`whitespace-nowrap border px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider ${s.className}`}>{s.label}</span>
}

const PAYMENT_LABELS: Record<string, string> = {
  ORANGE_MONEY: 'Orange Money', MOOV_MONEY: 'Moov Money', WAVE: 'Wave', CARD: 'Carte', CASH_ON_DELIVERY: 'À la livraison',
  MOBILE_MONEY_TRANSFER: 'Transfert Mobile Money',
  INITIE: 'Initié', EN_ATTENTE: 'En attente', CONFIRME: 'Confirmé', ECHOUE: 'Échoué', ANNULE: 'Annulé', EXPIRE: 'Expiré', REMBOURSE: 'Remboursé',
}

const dateTime = (iso?: string) => (iso ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : '—')

/** Suivi des commandes (EF-39). */
export function OrdersListPage() {
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? '') as OrderStatus | ''
  const q = params.get('q') ?? ''
  const page = Number(params.get('page') ?? 0)
  const [search, setSearch] = useState(q)
  const orders = useQuery({
    queryKey: ['admin', 'orders', status, q, page],
    queryFn: () => salesAdminApi.orders.search({ status: status || undefined, q: q || undefined, page }),
    placeholderData: keepPreviousData,
  })
  const update = (next: Record<string, string>) => {
    const p = new URLSearchParams(params)
    Object.entries(next).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)))
    if (!('page' in next)) p.delete('page')
    setParams(p)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-4xl">Commandes</h1>
      <div className="flex flex-wrap items-end gap-3">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            update({ q: search.trim() })
          }}
        >
          <TextInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="N°, e-mail, téléphone" aria-label="Rechercher" className="w-64" />
          <Button type="submit" variant="ghost">Rechercher</Button>
        </form>
        <Select value={status} onChange={(e) => update({ status: e.target.value })} aria-label="Statut" className="w-56">
          <option value="">Tous les statuts</option>
          {Object.entries(ORDER_STATUS).map(([v, s]) => (
            <option key={v} value={v}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>
      <ProblemBanner problem={orders.error} />
      <div className="overflow-x-auto border border-ink-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-ink-soft text-[0.65rem] uppercase tracking-wider text-mute">
            <tr>
              <th className="px-4 py-3 font-bold">Commande</th>
              <th className="px-4 py-3 font-bold">Date</th>
              <th className="px-4 py-3 font-bold">Client</th>
              <th className="px-4 py-3 font-bold">Statut</th>
              <th className="px-4 py-3 text-right font-bold">Articles</th>
              <th className="px-4 py-3 text-right font-bold">Total</th>
            </tr>
          </thead>
          <tbody>
            {orders.data?.content.map((o) => (
              <tr key={o.id} className="border-t border-ink-line hover:bg-ink-soft/60">
                <td className="px-4 py-3">
                  <Link to={`/admin/orders/${o.id}`} className="font-semibold hover:text-signal">
                    {o.number}
                  </Link>
                </td>
                <td className="px-4 py-3 text-mute">{dateTime(o.createdAt)}</td>
                <td className="px-4 py-3">
                  {o.customer}
                  <span className="block text-xs text-mute">
                    {o.email} {o.city && `· ${o.city}`}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <OrderStatusBadge status={o.status} kind={o.kind} />
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{o.itemCount}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatAmount(o.total.amount, o.total.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.data?.content.length === 0 && <p className="p-8 text-center text-sm text-mute">Aucune commande.</p>}
      </div>
      {orders.data && orders.data.page.totalPages > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <Button variant="ghost" disabled={page === 0} onClick={() => update({ page: String(page - 1) })}>
            ←
          </Button>
          <span className="text-mute">
            {page + 1} / {orders.data.page.totalPages}
          </span>
          <Button variant="ghost" disabled={page + 1 >= orders.data.page.totalPages} onClick={() => update({ page: String(page + 1) })}>
            →
          </Button>
        </div>
      )}
    </div>
  )
}

export function OrderDetailPage() {
  const id = Number(useParams().id)
  const qc = useQueryClient()
  const order = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => salesAdminApi.orders.get(id) })
  const payments = useQuery({ queryKey: ['admin', 'order', id, 'payments'], queryFn: () => salesAdminApi.orders.payments(id) })
  const [note, setNote] = useState('')
  const onSaved = (o: AdminOrderDetail) => {
    qc.setQueryData(['admin', 'order', id], o)
    void qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
    void qc.invalidateQueries({ queryKey: ['admin', 'order', id, 'payments'] })
    void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
  }
  const received = useMutation({
    mutationFn: () => salesAdminApi.orders.paymentReceived(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'order', id] })
      void qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
    },
  })
  const change = useMutation({
    mutationFn: (status: OrderStatus) => salesAdminApi.orders.changeStatus(id, status, note.trim() || undefined),
    onSuccess: (o) => {
      setNote('')
      onSaved(o)
    },
  })

  if (order.isPending) return <p className="text-sm text-mute">Chargement…</p>
  if (order.isError) return <ProblemBanner problem={order.error} />
  const o = order.data
  const a = o.shippingAddress
  const money = (m: { amount: number; currency: string }) => formatAmount(m.amount, m.currency)

  return (
    <div className="max-w-6xl space-y-6">
      <Link to="/admin/orders" className="text-xs uppercase tracking-wider text-mute hover:text-paper">
        ← Commandes
      </Link>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-4xl">{o.number}</h1>
        <OrderStatusBadge status={o.status} kind={o.kind} />
      </div>
      <p className="text-sm text-mute">
        Créée le {dateTime(o.createdAt)}
        {o.paidAt && ` · payée le ${dateTime(o.paidAt)}`}
        {o.cancelledAt && ` · annulée le ${dateTime(o.cancelledAt)}`}
        {o.reservationExpiresAt && ` · réservation jusqu'à ${dateTime(o.reservationExpiresAt)}`}
      </p>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Section title={`Articles (${o.items.reduce((n, i) => n + i.quantity, 0)})`}>
          <ul className="divide-y divide-ink-line">
            {o.items.map((i, idx) => (
              <li key={idx} className="flex gap-4 py-3">
                <div className="h-16 w-14 shrink-0 overflow-hidden bg-ink-soft" style={i.kind === 'CUSTOMIZATION' ? { backgroundColor: '#d6d5d1' } : undefined}>
                  {i.imageUrl && <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-[0.65rem] font-bold uppercase tracking-wider text-mute">
                    {{ PRODUCT: 'Produit', CUSTOMIZATION: 'Création Studio — à produire', TICKET: 'Billet' }[i.kind]}
                  </p>
                  <p className="font-semibold">{i.name}</p>
                  <p className="text-xs text-mute">{[i.colorName, i.sizeLabel && `Taille ${i.sizeLabel}`, `× ${i.quantity}`, money(i.unitPrice)].filter(Boolean).join(' · ')}</p>
                </div>
                <p className="text-sm tabular-nums">{money(i.total)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-ink-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-mute">Sous-total</dt><dd>{money(o.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-mute">Livraison</dt><dd>{money(o.shippingFee)}</dd></div>
            {o.discount.amount > 0 && <div className="flex justify-between"><dt className="text-mute">Remise</dt><dd>− {money(o.discount)}</dd></div>}
            <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{money(o.total)}</dd></div>
          </dl>
        </Section>

        <div className="space-y-6">
          {payments.data?.some((p) => p.status === 'EN_ATTENTE') && (
            <Section title="Encaissement">
              <ProblemBanner problem={received.error} />
              <p className="mb-4 text-sm text-mute">
                {o.kind === 'TICKETS'
                  ? 'Vérifie la preuve de transfert reçue par WhatsApp (montant et numéro de commande), puis valide : les billets deviennent valables et le client les reçoit par e-mail.'
                  : 'Paiement à la livraison : valide quand le coursier a remis l’argent.'}
              </p>
              <Button
                disabled={received.isPending}
                onClick={() => window.confirm(`Confirmer la réception de ${formatAmount(o.total.amount, o.total.currency)} ?`) && received.mutate()}
              >
                ✓ Paiement reçu
              </Button>
            </Section>
          )}

          <Section title="Statut">
            <ProblemBanner problem={change.error} />
            {o.nextStates.length === 0 ? (
              <p className="text-sm text-mute">
                {o.status === 'EN_ATTENTE_PAIEMENT' ? 'En attente du paiement du client.' : 'Statut final.'}
              </p>
            ) : (
              <div className="space-y-3">
                <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note interne (facultatif)" aria-label="Note" />
                <div className="flex flex-wrap gap-2">
                  {o.nextStates.map((s) => (
                    <Button
                      key={s}
                      variant={s === 'ANNULEE' || s === 'REMBOURSEE' ? 'danger' : 'primary'}
                      disabled={change.isPending}
                      onClick={() =>
                        (s !== 'ANNULEE' && s !== 'REMBOURSEE') ||
                        window.confirm(`${ORDER_STATUS[s].label} : le stock sera réintégré. Confirmer ?`)
                          ? change.mutate(s)
                          : undefined
                      }
                    >
                      → {ORDER_STATUS[s].label}
                    </Button>
                  ))}
                </div>
                {o.nextStates.includes('REMBOURSEE') && (
                  <p className="text-xs text-mute">Le remboursement chez le prestataire (Orange Money, carte) se fait depuis son tableau de bord.</p>
                )}
              </div>
            )}
          </Section>

          <Section title="Client et livraison">
            <div className="space-y-1 text-sm">
              <p className="font-semibold">{a.fullName}</p>
              <p>{o.phone}</p>
              <p>{o.email}</p>
              <p className="pt-2 text-mute">{[a.line1, a.line2, a.city, a.country].filter(Boolean).join(', ')}</p>
              {o.shippingMethod && <p className="text-mute">{o.shippingMethod}</p>}
              {o.userId && <p className="pt-2 text-xs text-mute">Compte client #{o.userId}</p>}
            </div>
          </Section>

          <ShipmentForm order={o} onSaved={onSaved} />
        </div>
      </div>

      <Section title="Paiements">
        <ProblemBanner problem={payments.error} />
        {payments.data?.length === 0 && <p className="text-sm text-mute">Aucune tentative de paiement.</p>}
        <ul className="divide-y divide-ink-line text-sm">
          {payments.data?.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
              <span className="font-semibold">{PAYMENT_LABELS[p.method] ?? p.method}</span>
              <span className={p.status === 'CONFIRME' ? 'text-emerald-400' : p.status === 'ECHOUE' ? 'text-signal' : 'text-mute'}>
                {PAYMENT_LABELS[p.status] ?? p.status}
              </span>
              <span className="tabular-nums">{money(p.amount)}</span>
              <span className="text-xs text-mute">
                {p.provider} {p.providerReference && `· ${p.providerReference}`} · {dateTime(p.createdAt)}
              </span>
              {p.failureReason && <span className="w-full text-xs text-signal">{p.failureReason}</span>}
            </li>
          ))}
        </ul>
      </Section>

      {o.notes && (
        <Section title="Notes">
          <pre className="whitespace-pre-wrap font-sans text-sm text-mute">{o.notes}</pre>
        </Section>
      )}
    </div>
  )
}

function ShipmentForm({ order, onSaved }: { order: AdminOrderDetail; onSaved: (o: AdminOrderDetail) => void }) {
  const [form, setForm] = useState({
    carrier: order.shipment?.carrier ?? '',
    trackingNumber: order.shipment?.trackingNumber ?? '',
    trackingUrl: order.shipment?.trackingUrl ?? '',
  })
  const save = useMutation({ mutationFn: () => salesAdminApi.orders.shipment(order.id, form), onSuccess: onSaved })
  return (
    <Section title="Expédition">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
      >
        <ProblemBanner problem={save.error} />
        {order.shipment && (
          <p className="text-xs text-mute">
            {order.shipment.status}
            {order.shipment.shippedAt && ` · expédiée le ${dateTime(order.shipment.shippedAt)}`}
            {order.shipment.deliveredAt && ` · livrée le ${dateTime(order.shipment.deliveredAt)}`}
          </p>
        )}
        <Field label="Transporteur / coursier">
          <TextInput value={form.carrier} onChange={(e) => setForm({ ...form, carrier: e.target.value })} />
        </Field>
        <Field label="N° de suivi">
          <TextInput value={form.trackingNumber} onChange={(e) => setForm({ ...form, trackingNumber: e.target.value })} />
        </Field>
        <Field label="Lien de suivi">
          <TextInput type="url" value={form.trackingUrl} onChange={(e) => setForm({ ...form, trackingUrl: e.target.value })} />
        </Field>
        <Button type="submit" variant="ghost" disabled={save.isPending}>
          {save.isSuccess ? 'Enregistré' : 'Enregistrer'}
        </Button>
      </form>
    </Section>
  )
}
