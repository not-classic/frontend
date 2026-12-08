import { useTranslation } from 'react-i18next'
import type { SizeGuide } from '@/lib/api/catalog'

export function SizeGuideTable({ guide }: { guide: SizeGuide }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage ?? 'fr'
  const { columns = [], rows = [], unit = 'cm' } = guide.measurements
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="label mb-4 text-left text-mute">{t('product.measuresIn', { unit })}</caption>
          <thead>
            <tr className="border-b border-ink-line">
              <th scope="col" className="label py-3 pr-4">
                {t('product.size')}
              </th>
              {columns.map((c) => (
                <th key={c.key} scope="col" className="label py-3 pr-4">
                  {c.label[lang] ?? c.label.fr}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.size} className="border-b border-ink-line/60">
                <th scope="row" className="py-3 pr-4 font-semibold">
                  {r.size}
                </th>
                {columns.map((c) => (
                  <td key={c.key} className="py-3 pr-4 tabular-nums text-mute">
                    {r.values[c.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {guide.note && <p className="mt-6 text-sm text-mute">{guide.note}</p>}
    </div>
  )
}
