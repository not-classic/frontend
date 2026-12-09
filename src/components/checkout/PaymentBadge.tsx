import { useState } from 'react'
import type { PaymentMethod } from '@/lib/api/checkout'

/**
 * Identité visuelle des moyens de paiement. Les logos officiels (Orange Money, Moov Money, Wave, cartes, FedaPay)
 * sont des marques déposées : ils ne sont pas inclus. Une fois l'accord obtenu, déposer le fichier fourni par la
 * marque dans FRONTEND/public/payment/<nom>.svg (voir LOGO_FILES) : il remplace automatiquement le badge dessiné.
 */
const LOGO_FILES: Record<PaymentMethod, string> = {
  ORANGE_MONEY: '/payment/orange-money.svg',
  MOOV_MONEY: '/payment/moov-money.svg',
  WAVE: '/payment/wave.svg',
  CARD: '/payment/card.svg',
  CASH_ON_DELIVERY: '/payment/cash.svg',
}

/** Badges dessinés aux couleurs de chaque moyen (sans reproduire les logos des marques). */
const BADGES: Record<PaymentMethod, { bg: string; ring: string; mark: string; markBg: string; label: string; sub: string }> = {
  ORANGE_MONEY: { bg: '#ff7900', ring: '#ffb066', mark: '#ff7900', markBg: '#111111', label: 'OM', sub: '' },
  MOOV_MONEY: { bg: '#004a99', ring: '#f39200', mark: '#ffffff', markBg: '#f39200', label: 'MOOV', sub: '' },
  WAVE: { bg: '#1dc3f1', ring: '#8fe3fa', mark: '#1dc3f1', markBg: '#0b1f3a', label: 'WAVE', sub: '' },
  CARD: { bg: '#f5f5f2', ring: '#d6d5d1', mark: '#f5f5f2', markBg: '#111111', label: 'CB', sub: '' },
  CASH_ON_DELIVERY: { bg: '#2a2a2a', ring: '#4a4a4a', mark: '#2a2a2a', markBg: '#f5f5f2', label: 'CFA', sub: '' },
}

function Glyph({ method, color }: { method: PaymentMethod; color: string }) {
  switch (method) {
    case 'ORANGE_MONEY':
    case 'MOOV_MONEY':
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
  const [official, setOfficial] = useState(true)
  const b = BADGES[method]
  if (official) {
    return (
      <span className="flex h-10 w-[4.75rem] shrink-0 items-center justify-center overflow-hidden rounded-md bg-white p-1">
        <img
          src={LOGO_FILES[method]}
          alt=""
          className="max-h-full max-w-full object-contain"
          // Pas de fichier officiel déposé (ou index.html renvoyé à la place) : badge dessiné
          onError={() => setOfficial(false)}
          onLoad={(e) => e.currentTarget.naturalWidth === 0 && setOfficial(false)}
        />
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

/** Mention du prestataire sous les moyens Mobile Money (texte : le logo FedaPay demande l'accord de FedaPay). */
export function SecuredBy() {
  return (
    <p className="mt-4 flex items-center gap-2 text-xs text-mute">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
        <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      </svg>
      <span>
        Paiement Mobile Money sécurisé par <strong className="font-semibold text-paper">FedaPay</strong>
      </span>
    </p>
  )
}
