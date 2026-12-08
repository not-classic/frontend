import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, type ProductStatus } from '@/lib/api/admin'
import { formatAmount, fr } from './format'
import { Button, ProblemBanner, Select, StatusPill, TextInput } from './ui'

export default function ProductsPage() {
  const [status, setStatus] = useState<ProductStatus | ''>('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const products = useQuery({
    queryKey: ['admin', 'products', status, q, page],
    queryFn: () => adminApi.products.list({ status: status || undefined, q: q || undefined, page }),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl">Produits</h1>
        <Link to="/admin/products/new" className="inline-flex h-10 items-center bg-signal px-4 text-xs font-bold uppercase tracking-wider">
          Nouveau produit
        </Link>
      </div>

      <div className="flex flex-wrap gap-3">
        <TextInput
          type="search"
          placeholder="Rechercher (nom, slug)"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(0)
          }}
          className="max-w-xs"
        />
        <Select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ProductStatus | '')
            setPage(0)
          }}
          className="max-w-48"
          aria-label="Statut"
        >
          <option value="">Tous les statuts</option>
          <option value="ACTIVE">En ligne</option>
          <option value="DRAFT">Brouillons</option>
          <option value="ARCHIVED">Archivés</option>
        </Select>
      </div>

      <ProblemBanner problem={products.error} />

      <div className="overflow-x-auto border border-ink-line">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-ink-soft text-xs uppercase tracking-wider text-mute">
            <tr>
              <th className="p-3" scope="col">Produit</th>
              <th className="p-3" scope="col">Statut</th>
              <th className="p-3" scope="col">Catégorie</th>
              <th className="p-3 text-right" scope="col">Prix</th>
              <th className="p-3 text-right" scope="col">Variantes</th>
              <th className="p-3 text-right" scope="col">Stock</th>
            </tr>
          </thead>
          <tbody>
            {products.data?.content.map((p) => (
              <tr key={p.id} className="border-t border-ink-line hover:bg-ink-soft/60">
                <td className="p-3">
                  <Link to={`/admin/products/${p.id}`} className="flex items-center gap-3 hover:text-signal">
                    <span className="h-12 w-9 shrink-0 bg-ink-soft">
                      {p.thumbnailUrl && <img src={p.thumbnailUrl} alt="" className="h-full w-full object-cover" loading="lazy" />}
                    </span>
                    <span>
                      <span className="block font-semibold">{fr(p.name)}</span>
                      <span className="block text-xs text-mute">{p.slug}</span>
                    </span>
                  </Link>
                </td>
                <td className="p-3">
                  <StatusPill status={p.status} />
                  {p.exclusive && <span className="ml-2 text-xs text-signal">Exclusif</span>}
                </td>
                <td className="p-3 text-mute">{p.category}</td>
                <td className="p-3 text-right tabular-nums">{formatAmount(p.basePrice.amount, p.basePrice.currency)}</td>
                <td className="p-3 text-right tabular-nums">{p.variantCount}</td>
                <td className={`p-3 text-right tabular-nums ${p.totalStock === 0 ? 'text-signal' : ''}`}>{p.totalStock}</td>
              </tr>
            ))}
            {products.data?.content.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-mute">
                  Aucun produit.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {products.data && products.data.page.totalPages > 1 && (
        <div className="flex items-center gap-3 text-sm text-mute">
          <Button variant="ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            ←
          </Button>
          Page {page + 1} / {products.data.page.totalPages}
          <Button variant="ghost" disabled={page + 1 >= products.data.page.totalPages} onClick={() => setPage((p) => p + 1)}>
            →
          </Button>
        </div>
      )}
    </div>
  )
}
