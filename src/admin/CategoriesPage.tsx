import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { adminApi, cleanI18n, type AdminCategory } from '@/lib/api/admin'
import { Button, ProblemBanner, TextInput } from './ui'

type Draft = Omit<AdminCategory, 'id'>

const EMPTY: Draft = { slug: '', name: { fr: '', en: '' }, position: 0, active: true }

export default function CategoriesPage() {
  const qc = useQueryClient()
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.categories.list })
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'categories'] })
    void qc.invalidateQueries({ queryKey: ['admin', 'refs'] })
  }
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const create = useMutation({
    mutationFn: () => adminApi.categories.create({ ...draft, name: cleanI18n(draft.name) ?? {} }),
    onSuccess: () => {
      setDraft(EMPTY)
      refresh()
    },
  })

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-4xl">Catégories</h1>
      <p className="text-sm text-mute">Une catégorie utilisée par des produits ne peut pas être supprimée : désactivez-la.</p>
      <ProblemBanner problem={categories.error} />
      <div className="overflow-x-auto border border-ink-line">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-ink-soft text-xs uppercase tracking-wider text-mute">
            <tr>
              <th className="p-3" scope="col">Slug</th>
              <th className="p-3" scope="col">Nom FR</th>
              <th className="p-3" scope="col">Nom EN</th>
              <th className="p-3" scope="col">Ordre</th>
              <th className="p-3" scope="col">Active</th>
              <th className="p-3" scope="col" />
            </tr>
          </thead>
          <tbody>
            {categories.data?.map((c) => <CategoryRow key={c.id} category={c} onChanged={refresh} />)}
            <tr className="border-t border-ink-line bg-ink-soft/40">
              <CategoryCells value={draft} onChange={setDraft} />
              <td className="p-2">
                <Button onClick={() => create.mutate()} disabled={!draft.slug || !draft.name.fr || create.isPending}>
                  Ajouter
                </Button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <ProblemBanner problem={create.error} />
    </div>
  )
}

function CategoryRow({ category, onChanged }: { category: AdminCategory; onChanged: () => void }) {
  const [value, setValue] = useState<Draft>({
    slug: category.slug,
    name: { fr: category.name.fr ?? '', en: category.name.en ?? '' },
    position: category.position,
    active: category.active,
  })
  const save = useMutation({
    mutationFn: () => adminApi.categories.update(category.id, { ...value, name: cleanI18n(value.name) ?? {} }),
    onSuccess: onChanged,
  })
  const remove = useMutation({ mutationFn: () => adminApi.categories.remove(category.id), onSuccess: onChanged })
  return (
    <>
      <tr className="border-t border-ink-line">
        <CategoryCells value={value} onChange={setValue} />
        <td className="flex gap-2 p-2">
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            OK
          </Button>
          <Button variant="danger" aria-label="Supprimer" onClick={() => window.confirm('Supprimer cette catégorie ?') && remove.mutate()}>
            ×
          </Button>
        </td>
      </tr>
      {(save.error || remove.error) && (
        <tr>
          <td colSpan={6} className="px-2 pb-2">
            <ProblemBanner problem={save.error ?? remove.error} />
          </td>
        </tr>
      )}
    </>
  )
}

function CategoryCells({ value, onChange }: { value: Draft; onChange: (d: Draft) => void }) {
  return (
    <>
      <td className="p-2">
        <TextInput aria-label="Slug" value={value.slug} onChange={(e) => onChange({ ...value, slug: e.target.value })} placeholder="slug" />
      </td>
      <td className="p-2">
        <TextInput aria-label="Nom FR" value={value.name.fr ?? ''} onChange={(e) => onChange({ ...value, name: { ...value.name, fr: e.target.value } })} />
      </td>
      <td className="p-2">
        <TextInput aria-label="Nom EN" value={value.name.en ?? ''} onChange={(e) => onChange({ ...value, name: { ...value.name, en: e.target.value } })} />
      </td>
      <td className="p-2">
        <TextInput aria-label="Ordre" type="number" min={0} value={value.position} onChange={(e) => onChange({ ...value, position: Number(e.target.value) })} className="w-20" />
      </td>
      <td className="p-2">
        <input aria-label="Active" type="checkbox" className="accent-[#E30613]" checked={value.active} onChange={(e) => onChange({ ...value, active: e.target.checked })} />
      </td>
    </>
  )
}
