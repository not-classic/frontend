import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/lib/api/client'
import { AreaChart, BarList, ColumnChart, CountUp } from './charts'
import { VIZ } from './vizTokens'
import { ProblemBanner } from './ui'

interface Kpis {
  revenue: number
  orders: number
  averageBasket: number
  pendingOrders: number
  creations: number
  savedCreations: number
  newCustomers: number
  communityJoins: number
}
interface LabelValue {
  label: string
  value: number
}
interface Dashboard {
  from: string
  to: string
  days: number
  currency: string
  current: Kpis
  previous: Kpis
  revenueByDay: { day: string; value: number }[]
  creationsByDay: { day: string; value: number }[]
  ordersByStatus: LabelValue[]
  topProducts: LabelValue[]
  topDesigns: LabelValue[]
  zones: LabelValue[]
  garments: LabelValue[]
  stockAlerts: { product: string; sku: string; color: string; size: string; available: number; threshold: number }[]
  catalog: { activeProducts: number; draftProducts: number; variants: number; stockUnits: number; stockValue: number; designs: number; mediaFiles: number; mediaBytes: number }
  recentCreations: { id: string; garment: string; previewUrl?: string; price: number; createdAt: string }[]
  events?: { upcoming: number; ticketsSold: number; ticketRevenue: number; nextTitle?: string; nextStartsAt?: string; nextSold: number; nextCapacity: number }
}

const PERIODS = [
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
  { days: 90, label: '90 jours' },
  { days: 365, label: '12 mois' },
]

const STATUS_LABELS: Record<string, string> = {
  EN_ATTENTE_PAIEMENT: 'En attente de paiement', PAYEE: 'Payée', CONFIRMEE: 'Confirmée (à la livraison)',
  EN_PRODUCTION: 'En production', PRETE: 'Prête', EXPEDIEE: 'Expédiée', LIVREE: 'Livrée', ANNULEE: 'Annulée', REMBOURSEE: 'Remboursée',
}

const xof = (n: number) => `${new Intl.NumberFormat('fr-FR').format(n)} F CFA`
const xofAxis = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M` : n >= 1000 ? `${Math.round(n / 1000)} k` : String(n)
const int = (n: number) => new Intl.NumberFormat('fr-FR').format(n)

/** Tableau de bord (EF-43) : chiffres-clés vs période précédente, évolutions, classements, stock, créations. */
export default function DashboardPage() {
  const [days, setDays] = useState(30)
  const dashboard = useQuery({
    queryKey: ['admin', 'dashboard', days],
    queryFn: () => api.get<Dashboard>('/admin/stats/dashboard', { params: { days } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const d = dashboard.data

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.25em] text-signal">NOT CLASSIC — pilotage</p>
          <h1 className="mt-2 text-5xl md:text-6xl">Tableau de bord</h1>
          {d && <p className="mt-2 text-sm text-mute">Du {fullDate(d.from)} au {fullDate(d.to)} · comparé aux {d.days} jours précédents</p>}
        </div>
        {/* Filtre de période : une seule rangée, au-dessus de tous les graphiques */}
        <div role="group" aria-label="Période" className="flex border border-ink-line">
          {PERIODS.map((p) => (
            <button
              key={p.days}
              type="button"
              aria-pressed={days === p.days}
              onClick={() => setDays(p.days)}
              className={`h-10 px-4 text-xs font-bold uppercase tracking-wider transition-colors ${days === p.days ? 'bg-paper text-ink' : 'text-mute hover:text-paper'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <ProblemBanner problem={dashboard.error} />
      {!d ? (
        <div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-36 animate-pulse bg-ink-soft" />)}</div>
      ) : (
        <div className={`space-y-8 transition-opacity ${dashboard.isPlaceholderData ? 'opacity-60' : ''}`}>
          {/* Chiffres-clés */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Chiffre d'affaires" value={d.current.revenue} previous={d.previous.revenue} format={xof} hero index={0} />
            <Kpi label="Commandes" value={d.current.orders} previous={d.previous.orders} format={int} index={1} />
            <Kpi label="Panier moyen" value={d.current.averageBasket} previous={d.previous.averageBasket} format={xof} index={2} />
            <Kpi label="Créations Studio" value={d.current.creations} previous={d.previous.creations} format={int} index={3}
              note={`${int(d.current.savedCreations)} sauvegardée(s)`} />
            <Kpi label="Nouveaux clients" value={d.current.newCustomers} previous={d.previous.newCustomers} format={int} index={4} />
            <Kpi label="Adhésions MINDSET" value={d.current.communityJoins} previous={d.previous.communityJoins} format={int} index={5} />
            <Kpi label="Valeur du stock" value={d.catalog.stockValue} format={xof} index={6} note={`${int(d.catalog.stockUnits)} pièces en stock`} />
            <PendingTile pending={d.current.pendingOrders} index={7} />
          </div>

          <Panel title="Chiffre d'affaires par jour" subtitle="Commandes payées ou confirmées, en F CFA">
            {d.revenueByDay.some((p) => p.value > 0) ? (
              <AreaChart data={d.revenueByDay} format={xof} formatAxis={xofAxis} label="Chiffre d'affaires" />
            ) : (
              <Empty text="Aucune vente sur la période. Les ventes s'afficheront ici dès l'ouverture du paiement (Sprint 3)." />
            )}
          </Panel>

          <div className="grid gap-8 xl:grid-cols-[2fr_1fr]">
            <Panel title="Créations du Custom Studio" subtitle="Nombre de créations enregistrées par jour">
              <ColumnChart data={d.creationsByDay} format={(n) => `${n} création(s)`} label="Créations" />
            </Panel>
            <Panel title="Vêtements personnalisés" subtitle="Répartition des créations">
              <BarList items={d.garments} format={int} empty="Aucune création sur la période." />
            </Panel>
          </div>

          <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
            <Panel title="Designs les plus posés">
              <BarList items={d.topDesigns} format={int} empty="Aucun design posé sur la période." />
            </Panel>
            <Panel title="Zones d'impression">
              <BarList items={d.zones} format={int} empty="Aucune zone utilisée sur la période." />
            </Panel>
            <Panel title="Produits les plus vendus" subtitle="Pièces vendues">
              <BarList items={d.topProducts} format={int} empty="Aucune vente sur la période." />
            </Panel>
          </div>

          <div className="grid gap-8 xl:grid-cols-[1fr_1.4fr]">
            <Panel title="Commandes par statut" subtitle="Commandes créées sur la période">
              <BarList items={d.ordersByStatus.map((s) => ({ label: STATUS_LABELS[s.label] ?? s.label, value: s.value }))} format={int} empty="Aucune commande sur la période." />
            </Panel>
            <Panel title="Alertes de stock" subtitle="Variantes en ligne épuisées ou sous leur seuil" action={<Link to="/admin/products" className="text-xs uppercase tracking-wider text-mute hover:text-paper">Produits →</Link>}>
              {d.stockAlerts.length === 0 ? (
                <Empty text="Aucune alerte : tout le catalogue en ligne est disponible." />
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wider text-[#9c9c9c]">
                    <tr><th scope="col" className="pb-2">Produit</th><th scope="col" className="pb-2">Variante</th><th scope="col" className="pb-2 text-right">Dispo</th><th scope="col" className="pb-2 pl-4">État</th></tr>
                  </thead>
                  <tbody>
                    {d.stockAlerts.map((a) => (
                      <tr key={a.sku} className="border-t border-white/5">
                        <td className="py-2 pr-3">{a.product}</td>
                        <td className="py-2 pr-3 text-[#9c9c9c]">{a.color} · {a.size}</td>
                        <td className="py-2 text-right tabular-nums">{a.available}</td>
                        <td className="py-2 pl-4"><StockStatus soldOut={a.available === 0} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Panel>
          </div>

          {d.events && <EventsPanel events={d.events} />}

          <div className="grid gap-8 xl:grid-cols-[1fr_2fr]">
            <Panel title="Catalogue">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                <Stat label="Produits en ligne" value={int(d.catalog.activeProducts)} />
                <Stat label="Brouillons" value={int(d.catalog.draftProducts)} />
                <Stat label="Variantes actives" value={int(d.catalog.variants)} />
                <Stat label="Designs actifs" value={int(d.catalog.designs)} />
                <Stat label="Médias en base" value={int(d.catalog.mediaFiles)} />
                <Stat label="Poids des médias" value={`${(d.catalog.mediaBytes / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`} />
              </dl>
            </Panel>
            <Panel title="Dernières créations" subtitle="Aperçus exportés par le Custom Studio">
              {d.recentCreations.length === 0 ? (
                <Empty text="Aucune création pour l'instant." />
              ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {d.recentCreations.map((c, i) => (
                    <motion.li key={c.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.6 }}>
                      <div className="aspect-[5/6] overflow-hidden bg-[#d6d5d1]">
                        {c.previewUrl && <img src={c.previewUrl} alt={`Création ${c.garment}`} loading="lazy" className="h-full w-full object-cover" />}
                      </div>
                      <p className="mt-2 text-xs font-semibold">{c.garment} · {xof(c.price)}</p>
                      <p className="text-[0.65rem] text-[#9c9c9c]">{new Date(c.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</p>
                    </motion.li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  )
}

function Kpi({ label, value, previous, format, hero = false, note, index }: {
  label: string; value: number; previous?: number; format: (n: number) => string; hero?: boolean; note?: string; index: number
}) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={`relative overflow-hidden bg-ink-soft p-5 ${hero ? 'sm:col-span-2' : ''}`}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
    >
      {hero && <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-signal" />}
      <p className="text-xs uppercase tracking-wider text-[#9c9c9c]">{label}</p>
      <p className={`mt-3 font-display tabular-nums leading-none ${hero ? 'text-5xl md:text-6xl' : 'text-4xl'}`}>
        <CountUp value={value} format={format} />
      </p>
      <div className="mt-3 min-h-5 text-xs text-[#9c9c9c]">
        {previous !== undefined ? <Delta value={value} previous={previous} /> : note}
        {previous !== undefined && note && <span className="ml-2">· {note}</span>}
      </div>
    </motion.div>
  )
}

/** Évolution vs période précédente : icône colorée + texte (jamais la couleur seule). */
function Delta({ value, previous }: { value: number; previous: number }) {
  if (previous === 0 && value === 0) return <span>— stable (aucune donnée)</span>
  if (previous === 0) return <span><span style={{ color: VIZ.good }} aria-hidden>▲ </span>nouveau vs période précédente</span>
  const pct = Math.round(((value - previous) / previous) * 100)
  const up = pct >= 0
  return (
    <span>
      <span aria-hidden style={{ color: up ? VIZ.good : VIZ.critical }}>{up ? '▲' : '▼'} </span>
      {up ? '+' : '−'}{Math.abs(pct)} % vs période précédente
    </span>
  )
}

function PendingTile({ pending, index }: { pending: number; index: number }) {
  return (
    <Kpi label="Commandes en attente de paiement" value={pending} format={int} index={index}
      note={pending > 0 ? '⚠ à surveiller (réservation 15 min)' : 'Aucune en attente'} />
  )
}

function StockStatus({ soldOut }: { soldOut: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <span aria-hidden className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[0.6rem] font-bold text-[#111]" style={{ backgroundColor: soldOut ? VIZ.critical : VIZ.warning }}>
        {soldOut ? '×' : '!'}
      </span>
      {soldOut ? 'Épuisé' : 'Stock bas'}
    </span>
  )
}

function Panel({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="bg-ink-soft p-5 md:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-sans text-sm font-bold normal-case tracking-wide">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-[#9c9c9c]">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-[#9c9c9c]">{label}</dt>
      <dd className="mt-1 font-display text-3xl tabular-nums">{value}</dd>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="border border-dashed border-white/10 px-4 py-10 text-center text-sm text-[#9c9c9c]">{text}</p>
}

function fullDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

/** OUR EVENTS : billetterie cumulée et remplissage du prochain événement (barre + libellé, jamais la couleur seule). */
function EventsPanel({ events }: { events: NonNullable<Dashboard['events']> }) {
  const pct = events.nextCapacity > 0 ? Math.min(100, Math.round((events.nextSold / events.nextCapacity) * 100)) : 0
  return (
    <Panel
      title="OUR EVENTS"
      subtitle="Billetterie, tous événements confondus"
      action={<Link to="/admin/events" className="text-xs uppercase tracking-wider text-mute hover:text-paper">Événements →</Link>}
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr]">
        <dl className="grid grid-cols-3 gap-x-6 gap-y-5 lg:grid-cols-1 xl:grid-cols-3">
          <Stat label="À venir" value={int(events.upcoming)} />
          <Stat label="Billets vendus" value={int(events.ticketsSold)} />
          <Stat label="Recette billets" value={xof(events.ticketRevenue)} />
        </dl>
        {events.nextTitle ? (
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-wider text-mute">Prochain événement</p>
            <p className="mt-2 font-display text-3xl uppercase">{events.nextTitle}</p>
            {events.nextStartsAt && <p className="text-sm text-mute">{new Date(events.nextStartsAt).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })}</p>}
            <div className="mt-5 h-2 w-full bg-ink-line" role="meter" aria-label="Remplissage" aria-valuemin={0} aria-valuemax={events.nextCapacity} aria-valuenow={events.nextSold}>
              <div className="h-full rounded-r-[4px] bg-[#338ced]" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-sm">
              <span className="tabular-nums">{int(events.nextSold)}</span>
              <span className="text-mute"> / {int(events.nextCapacity)} billets · {pct} % de remplissage</span>
            </p>
          </div>
        ) : (
          <Empty text="Aucun événement publié à venir." />
        )}
      </div>
    </Panel>
  )
}
