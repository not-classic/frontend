import { useTranslation } from 'react-i18next'
import type { PaymentMethod } from '@/lib/api/checkout'

/**
 * Identité visuelle des moyens de paiement. Les logos officiels (Orange Money, Moov Money, Wave, cartes) sont des
 * marques déposées : ils ne sont pas inclus. Une fois l'accord obtenu, déposer le fichier de la marque dans
 * FRONTEND/src/assets/payment/ (orange-money, moov-money, wave, card ou cash, en .svg, .png ou .webp) : il est
 * détecté au build et remplace le badge dessiné, sans aucune requête réseau pour un logo absent.
 */
const FILES = import.meta.glob<string>('/src/assets/payment/*.{svg,png,webp}', { eager: true, query: '?url', import: 'default' })

const FILE_NAMES: Record<PaymentMethod, string> = {
  ORANGE_MONEY: 'orange-money',
  MOOV_MONEY: 'moov-money',
  WAVE: 'wave',
  CARD: 'card',
  CASH_ON_DELIVERY: 'cash',
  MOBILE_MONEY_TRANSFER: 'mobile-money',
}

function officialLogo(method: PaymentMethod): string | undefined {
  const name = FILE_NAMES[method]
  const key = Object.keys(FILES).find((path) => path.split('/').pop()?.replace(/\.(svg|png|webp)$/, '') === name)
  return key ? FILES[key] : undefined
}

/** Badges dessinés aux couleurs de chaque moyen (sans reproduire les logos des marques). */
const BADGES: Record<PaymentMethod, { bg: string; ring: string; mark: string; markBg: string; label: string; sub: string }> = {
  ORANGE_MONEY: { bg: '#ff7900', ring: '#ffb066', mark: '#ff7900', markBg: '#111111', label: 'OM', sub: '' },
  MOOV_MONEY: { bg: '#004a99', ring: '#f39200', mark: '#ffffff', markBg: '#f39200', label: 'MOOV', sub: '' },
  WAVE: { bg: '#1dc3f1', ring: '#8fe3fa', mark: '#1dc3f1', markBg: '#0b1f3a', label: 'WAVE', sub: '' },
  CARD: { bg: '#f5f5f2', ring: '#d6d5d1', mark: '#f5f5f2', markBg: '#111111', label: 'CB', sub: '' },
  CASH_ON_DELIVERY: { bg: '#2a2a2a', ring: '#4a4a4a', mark: '#2a2a2a', markBg: '#f5f5f2', label: 'CFA', sub: '' },
  MOBILE_MONEY_TRANSFER: { bg: '#E30613', ring: '#ff6b74', mark: '#E30613', markBg: '#ffffff', label: 'MOMO', sub: '' },
}

function Glyph({ method, color }: { method: PaymentMethod; color: string }) {
  switch (method) {
    case 'ORANGE_MONEY':
    case 'MOOV_MONEY':
    case 'MOBILE_MONEY_TRANSFER':
      // téléphone + onde : paiement mobile
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" aria-hidden>
          <rect x="6" y="2.5" width="9" height="19" rx="2" />
          <path d="M10 18.5h1" />
          <path d="M18 8.5a4 4 0 0 1 0 5M20.5 6.5a7 7 0 0 1 0 9" />
        </svg>
      )
    case 'WAVE':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <path d="M2 14c2.5 0 2.5-4 5-4s2.5 4 5 4 2.5-4 5-4 2.5 4 5 4" />
        </svg>
      )
    case 'CARD':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke={color} strokeWidth="2" aria-hidden>
          <rect x="2.5" y="5" width="19" height="14" rx="2" />
          <path d="M2.5 9.5h19M6 15h4" strokeLinecap="round" />
        </svg>
      )
    case 'CASH_ON_DELIVERY':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke={color} strokeWidth="2" aria-hidden>
          <rect x="2.5" y="6" width="19" height="12" rx="1.5" />
          <circle cx="12" cy="12" r="2.6" />
        </svg>
      )
  }
}

export function PaymentBadge({ method }: { method: PaymentMethod }) {
  const logo = officialLogo(method)
  const b = BADGES[method]
  if (logo) {
    return (
      <span className="flex h-10 w-[4.75rem] shrink-0 items-center justify-center overflow-hidden rounded-md bg-white p-1">
        <img src={logo} alt="" className="max-h-full max-w-full object-contain" />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className="relative flex h-10 w-[4.75rem] shrink-0 items-center gap-1.5 overflow-hidden rounded-md px-1.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]"
      style={{ background: `linear-gradient(135deg, ${b.bg} 0%, ${b.bg} 55%, ${b.ring} 160%)` }}
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: b.markBg }}>
        <Glyph method={method} color={b.mark} />
      </span>
      <span className="flex min-w-0 flex-col leading-none" style={{ color: method === 'CARD' ? '#111111' : '#ffffff' }}>
        <span className="text-[0.68rem] font-black tracking-wide">{b.label}</span>
        {b.sub && <span className="truncate text-[0.45rem] font-semibold uppercase tracking-wider opacity-80">{b.sub}</span>}
      </span>
    </span>
  )
}

/** Moyens de paiement en ligne à venir : affichés, désactivés, « Bientôt disponible ». */
export function ComingSoonPayments() {
  const { t } = useTranslation()
  return (
    <div className="mt-6" aria-label={t('checkout.comingSoon')}>
      <p className="label mb-3 text-mute">{t('checkout.comingSoon')}</p>
      <div className="flex flex-wrap gap-3">
        {(['ORANGE_MONEY', 'MOOV_MONEY'] as const).map((m) => (
          <div key={m} aria-disabled className="flex items-center gap-3 border border-dashed border-ink-line px-3 py-2 opacity-60 grayscale-[35%]">
            <PaymentBadge method={m} />
            <span className="text-sm">
              <span className="block font-semibold">{t(`checkout.methods.${m}`)}</span>
              <span className="block text-xs text-mute">{t('checkout.soon')}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
