import type { ComponentType } from 'react'

type PageModule = { default: ComponentType }

/** Pages de la boutique : un fichier JS par page (ENF-02), partagé par le routeur et le préchargement. */
export const shopPages = {
  '/': () => import('@/pages/HomePage'),
  '/shop': () => import('@/pages/ShopPage'),
  '/shop/:slug': () => import('@/pages/ProductPage'),
  '/studio': () => import('@/pages/StudioPage'),
  '/mindset': () => import('@/pages/MindsetPage'),
  '/contact': () => import('@/pages/ContactPage'),
  '/compte': () => import('@/pages/AccountPage'),
  '/events': () => import('@/pages/EventsPage'),
  '/events/:slug': () => import('@/pages/EventPage'),
  '/panier': () => import('@/pages/CartPage'),
  '/checkout': () => import('@/pages/CheckoutPage'),
  '/checkout/billets': () => import('@/pages/TicketCheckoutPage'),
  '/commande/:number': () => import('@/pages/OrderPage'),
} satisfies Record<string, () => Promise<PageModule>>

export type ShopPath = keyof typeof shopPages

/** Télécharge une page avant le clic (survol, focus) : la navigation devient instantanée. Sans effet si déjà en cache. */
export function prefetchPage(path: ShopPath): void {
  void shopPages[path]().catch(() => undefined)
}

/** Une fois le site affiché et le navigateur au repos : les pages les plus visitées, sauf en économie de données. */
export function prefetchWhenIdle(): void {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (connection?.saveData || /2g/.test(connection?.effectiveType ?? '')) return
  const run = () => (['/shop', '/shop/:slug', '/studio', '/contact'] as const).forEach(prefetchPage)
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 })
  else setTimeout(run, 2000)
}
