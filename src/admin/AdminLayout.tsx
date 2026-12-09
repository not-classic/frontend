import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { adminApi } from '@/lib/api/admin'
import { restoreSession } from '@/lib/api/client'
import { useAuthStore } from '@/stores/authStore'

const NAV = [
  { to: '/admin/dashboard', label: 'Tableau de bord' },
  { to: '/admin/orders', label: 'Commandes' },
  { to: '/admin/products', label: 'Produits' },
  { to: '/admin/collections', label: 'Collections' },
  { to: '/admin/categories', label: 'Catégories' },
  { to: '/admin/studio/garments', label: 'Studio — vêtements' },
  { to: '/admin/studio/designs', label: 'Studio — designs' },
  { to: '/admin/events', label: 'Événements' },
  { to: '/admin/tickets', label: 'Contrôle billets' },
  { to: '/admin/promo-codes', label: 'Codes promo' },
  { to: '/admin/shipping', label: 'Livraison' },
  { to: '/admin/settings', label: 'Paramètres' },
]

/** Garde + mise en page du back-office : réservé aux rôles ADMIN (catalogue) et OPERATOR (commandes, Sprint 3). */
export default function AdminLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const accessToken = useAuthStore((s) => s.accessToken)
  const [checked, setChecked] = useState(Boolean(accessToken))

  useEffect(() => {
    document.title = 'Back-office — NOT CLASSIC'
    if (accessToken) return
    let cancelled = false
    void restoreSession().finally(() => {
      if (!cancelled) setChecked(true)
    })
    return () => {
      cancelled = true
    }
  }, [accessToken])

  // Un jeton présent suffit : la restauration le pose PUIS relance cet effet, dont le nettoyage annule le
  // setChecked de la première exécution (bug « Chargement… » infini après rechargement).
  if (!checked && !accessToken) return <p className="p-10 text-sm text-mute">Chargement…</p>
  if (!accessToken || !user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  if (user.role !== 'ADMIN' && user.role !== 'OPERATOR') return <Navigate to="/" replace />

  const logout = async () => {
    const { refreshToken, clear } = useAuthStore.getState()
    if (refreshToken) await adminApi.logout(refreshToken).catch(() => undefined)
    clear()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[220px_1fr]">
      <aside className="border-b border-ink-line p-5 md:min-h-dvh md:border-b-0 md:border-r">
        <Link to="/" className="block">
          <img src="/brand/logo-white.webp" alt="NOT CLASSIC" className="h-8 w-auto" />
        </Link>
        <p className="mt-2 text-[0.65rem] font-bold uppercase tracking-[0.2em] text-mute">Back-office</p>
        <nav aria-label="Back-office" className="mt-8">
          <ul className="flex gap-4 overflow-x-auto md:flex-col md:gap-1">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    `block whitespace-nowrap py-2 text-sm md:px-3 ${isActive ? 'text-paper md:bg-ink-soft' : 'text-mute hover:text-paper'}`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-8 hidden border-t border-ink-line pt-5 text-xs text-mute md:block">
          <p className="truncate">{user.email}</p>
          <button type="button" onClick={() => void logout()} className="mt-3 uppercase tracking-wider hover:text-signal">
            Déconnexion
          </button>
        </div>
      </aside>
      <main className="min-w-0 p-5 md:p-10">
        <Outlet />
      </main>
    </div>
  )
}
