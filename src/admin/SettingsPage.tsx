import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { adminApi, type Setting } from '@/lib/api/admin'
import { Button, ProblemBanner, TextArea, TextInput } from './ui'

/** Paramètres du site (EF-42 : lien WhatsApp NOT CLASSIC MINDSET, HOME, paiement à la livraison…). */
export default function SettingsPage() {
  const settings = useQuery({ queryKey: ['admin', 'settings'], queryFn: adminApi.settings.list })
  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-4xl">Paramètres</h1>
      <p className="text-sm text-mute">
        Chaque valeur est vérifiée avant enregistrement. Les textes de la HOME sont au format JSON{' '}
        <code>{'{"fr": "…", "en": "…"}'}</code>.
      </p>
      <ProblemBanner problem={settings.error} />
      <ul className="space-y-3">
        {settings.data?.map((s) => (
          <SettingRow key={s.key} setting={s} />
        ))}
      </ul>
    </div>
  )
}

function SettingRow({ setting }: { setting: Setting }) {
  const qc = useQueryClient()
  const [value, setValue] = useState(setting.value)
  const save = useMutation({
    mutationFn: () => adminApi.settings.update(setting.key, value),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'settings'] }),
  })
  const long = setting.value.length > 80 || setting.key.startsWith('home.philosophy')
  return (
    <li className="border border-ink-line p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <code className="text-sm font-semibold">{setting.key}</code>
        <span className="text-xs text-mute">{setting.publicValue ? 'Public' : 'Privé'}</span>
      </div>
      {setting.description && <p className="mt-1 text-xs text-mute">{setting.description}</p>}
      <div className="mt-3 flex gap-3">
        {long ? (
          <TextArea aria-label={setting.key} value={value} onChange={(e) => setValue(e.target.value)} />
        ) : (
          <TextInput aria-label={setting.key} value={value} onChange={(e) => setValue(e.target.value)} />
        )}
        <Button onClick={() => save.mutate()} disabled={value === setting.value || save.isPending} className="shrink-0">
          Enregistrer
        </Button>
      </div>
      {save.isSuccess && value === save.data.value && <p className="mt-2 text-xs text-emerald-400">Enregistré.</p>}
      {save.error && (
        <div className="mt-2">
          <ProblemBanner problem={save.error} />
        </div>
      )}
    </li>
  )
}
