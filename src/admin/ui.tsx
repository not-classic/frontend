import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import type { I18nText, ProductStatus } from '@/lib/api/admin'
import type { ProblemDetail } from '@/lib/api/types'

/** Back-office : interface volontairement sobre et dense, en français (outil interne de l'équipe). */

export const inputClass =
  'h-10 w-full border border-ink-line bg-ink-soft px-3 text-sm text-paper outline-none transition-colors focus:border-paper disabled:opacity-50'

export function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-semibold uppercase tracking-wider text-mute">{label}</span>
      {children}
      {hint && <span className="text-xs text-mute/80">{hint}</span>}
    </label>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ''}`} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputClass} ${props.className ?? ''}`} />
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`min-h-24 w-full border border-ink-line bg-ink-soft p-3 text-sm text-paper outline-none focus:border-paper ${props.className ?? ''}`}
    />
  )
}

/** Saisie d'un texte traduisible FR (obligatoire) / EN côte à côte. */
export function LocalizedField({
  label,
  value,
  onChange,
  multiline = false,
  required = false,
}: {
  label: string
  value: I18nText | undefined
  onChange: (value: I18nText) => void
  multiline?: boolean
  required?: boolean
}) {
  const Input = multiline ? TextArea : TextInput
  return (
    <fieldset className="grid gap-3 md:grid-cols-2">
      <legend className="sr-only">{label}</legend>
      {(['fr', 'en'] as const).map((lang) => (
        <Field key={lang} label={`${label} — ${lang.toUpperCase()}${lang === 'fr' && required ? ' *' : ''}`}>
          <Input
            value={value?.[lang] ?? ''}
            required={lang === 'fr' && required}
            onChange={(e: { target: { value: string } }) => onChange({ ...value, [lang]: e.target.value })}
          />
        </Field>
      ))}
    </fieldset>
  )
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const styles = {
    primary: 'bg-paper text-ink hover:bg-paper/85',
    ghost: 'border border-ink-line text-paper hover:border-paper',
    danger: 'border border-signal/60 text-signal hover:bg-signal hover:text-paper',
  }[variant]
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-10 items-center justify-center gap-2 px-4 text-xs font-bold uppercase tracking-wider transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles} ${className}`}
    />
  )
}

export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="border border-ink-line p-5 md:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-sans text-sm font-bold normal-case tracking-wider">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  )
}

const STATUS_STYLES: Record<ProductStatus, string> = {
  DRAFT: 'border-mute text-mute',
  ACTIVE: 'border-emerald-500 text-emerald-400',
  ARCHIVED: 'border-ink-line text-mute/70',
}
const STATUS_LABELS: Record<ProductStatus, string> = { DRAFT: 'Brouillon', ACTIVE: 'En ligne', ARCHIVED: 'Archivé' }

export function StatusPill({ status }: { status: ProductStatus }) {
  return <span className={`border px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider ${STATUS_STYLES[status]}`}>{STATUS_LABELS[status]}</span>
}

/** Affiche une erreur API (RFC 7807) : message + erreurs de validation par champ. */
export function ProblemBanner({ problem }: { problem: unknown }) {
  if (!problem) return null
  const p = problem as ProblemDetail
  return (
    <div role="alert" className="border border-signal/60 bg-signal/10 p-4 text-sm">
      <p className="font-semibold">{p.detail ?? 'Une erreur est survenue.'}</p>
      {p.errors && p.errors.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-mute">
          {p.errors.map((e) => (
            <li key={e.field + e.message}>
              <code>{e.field}</code> : {e.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
