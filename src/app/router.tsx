import type { ComponentType } from 'react'
import { Navigate, createBrowserRouter } from 'react-router-dom'
import { Layout } from '@/components/layout/Layout'

/** Code-splitting par route (ENF-02) via le chargement paresseux natif de React Router. */
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
})

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, lazy: page(() => import('@/pages/HomePage')) },
      { path: 'shop', lazy: page(() => import('@/pages/ShopPage')) },
      { path: 'shop/:slug', lazy: page(() => import('@/pages/ProductPage')) },
      { path: 'studio', lazy: page(() => import('@/pages/StudioPage')) },
      { path: 'mindset', lazy: page(() => import('@/pages/MindsetPage')) },
      { path: 'contact', lazy: page(() => import('@/pages/ContactPage')) },
      { path: 'compte', lazy: page(() => import('@/pages/AccountPage')) },
      { path: 'events', lazy: page(() => import('@/pages/EventsPage')) },
      { path: 'events/:slug', lazy: page(() => import('@/pages/EventPage')) },
      { path: 'panier', lazy: page(() => import('@/pages/CartPage')) },
      { path: 'checkout', lazy: page(() => import('@/pages/CheckoutPage')) },
      { path: 'checkout/billets', lazy: page(() => import('@/pages/TicketCheckoutPage')) },
      { path: 'commande/:number', lazy: page(() => import('@/pages/OrderPage')) },
      { path: '*', lazy: page(() => import('@/pages/NotFoundPage')) },
    ],
  },
  // Page de paiement du prestataire simulé (dev) : hors du layout du site, comme une page externe
  { path: 'paiement/simulateur/:reference', lazy: page(() => import('@/pages/FakePaymentPage')) },
  // Back-office : bundle séparé, jamais chargé par les visiteurs de la boutique
  { path: 'admin/login', lazy: page(() => import('@/admin/AdminLoginPage')) },
  {
    path: 'admin',
    lazy: page(() => import('@/admin/AdminLayout')),
    children: [
      { index: true, element: <Navigate to="dashboard" replace /> },
      { path: 'dashboard', lazy: page(() => import('@/admin/DashboardPage')) },
      { path: 'products', lazy: page(() => import('@/admin/ProductsPage')) },
      { path: 'products/:id', lazy: page(() => import('@/admin/ProductEditPage')) },
      { path: 'collections', lazy: async () => ({ Component: (await import('@/admin/CollectionsPage')).CollectionsListPage }) },
      { path: 'collections/:id', lazy: async () => ({ Component: (await import('@/admin/CollectionsPage')).CollectionEditPage }) },
      { path: 'categories', lazy: page(() => import('@/admin/CategoriesPage')) },
      { path: 'studio/garments', lazy: page(() => import('@/admin/StudioGarmentsPage')) },
      { path: 'studio/designs', lazy: page(() => import('@/admin/StudioDesignsPage')) },
      { path: 'orders', lazy: async () => ({ Component: (await import('@/admin/OrdersPage')).OrdersListPage }) },
      { path: 'orders/:id', lazy: async () => ({ Component: (await import('@/admin/OrdersPage')).OrderDetailPage }) },
      { path: 'promo-codes', lazy: page(() => import('@/admin/PromoCodesPage')) },
      { path: 'shipping', lazy: page(() => import('@/admin/ShippingPage')) },
      { path: 'tickets', lazy: page(() => import('@/admin/TicketCheckPage')) },
      { path: 'events', lazy: async () => ({ Component: (await import('@/admin/EventsPage')).EventsListPage }) },
      { path: 'events/:id', lazy: async () => ({ Component: (await import('@/admin/EventsPage')).EventEditPage }) },
      { path: 'settings', lazy: page(() => import('@/admin/SettingsPage')) },
    ],
  },
])
