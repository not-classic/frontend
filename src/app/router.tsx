import type { ComponentType } from 'react'
import { Navigate, createBrowserRouter } from 'react-router-dom'
import { shopPages } from '@/app/pages'
import { Layout } from '@/components/layout/Layout'

/** Code-splitting par route (ENF-02) via le chargement paresseux natif de React Router. */
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
})

/** Pendant le tout premier chargement, le loader d'index.html est déjà à l'écran : rien d'autre à afficher. */
const nothing = () => null

export const router = createBrowserRouter([
  {
    HydrateFallback: nothing,
    element: <Layout />,
    children: [
      { index: true, lazy: page(shopPages['/']) },
      { path: 'shop', lazy: page(shopPages['/shop']) },
      { path: 'shop/:slug', lazy: page(shopPages['/shop/:slug']) },
      { path: 'studio', lazy: page(shopPages['/studio']) },
      { path: 'mindset', lazy: page(shopPages['/mindset']) },
      { path: 'contact', lazy: page(shopPages['/contact']) },
      { path: 'compte', lazy: page(shopPages['/compte']) },
      { path: 'events', lazy: page(shopPages['/events']) },
      { path: 'events/:slug', lazy: page(shopPages['/events/:slug']) },
      { path: 'panier', lazy: page(shopPages['/panier']) },
      { path: 'checkout', lazy: page(shopPages['/checkout']) },
      { path: 'checkout/billets', lazy: page(shopPages['/checkout/billets']) },
      { path: 'commande/:number', lazy: page(shopPages['/commande/:number']) },
      { path: '*', lazy: page(() => import('@/pages/NotFoundPage')) },
    ],
  },
  // Back-office : bundle séparé, jamais chargé par les visiteurs de la boutique
  { path: 'admin/login', HydrateFallback: nothing, lazy: page(() => import('@/admin/AdminLoginPage')) },
  {
    path: 'admin',
    HydrateFallback: nothing,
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
