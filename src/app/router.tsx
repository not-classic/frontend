import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router-dom'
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
      { path: 'studio', lazy: page(() => import('@/pages/StudioPage')) },
      { path: 'mindset', lazy: page(() => import('@/pages/MindsetPage')) },
      { path: 'contact', lazy: page(() => import('@/pages/ContactPage')) },
      { path: '*', lazy: page(() => import('@/pages/NotFoundPage')) },
    ],
  },
])
