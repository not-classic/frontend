import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { queryClient } from '@/app/queryClient'
import { decodeImage, runLoader, type BootStep } from '@/app/loader'
import { prefetchWhenIdle } from '@/app/pages'
import { router } from '@/app/router'
import { currentLanguage } from '@/i18n'
import { FALLBACK_HERO, homeQuery } from '@/lib/api/catalog'
import '@fontsource/anton/400.css'
import '@fontsource-variable/inter'
import '@/styles/index.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root element missing')

createRoot(root).render(
  <StrictMode>
    {/* reducedMotion="user" : Framer Motion respecte prefers-reduced-motion partout */}
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MotionConfig>
  </StrictMode>,
)

/** Le code de la première page est téléchargé et le routeur prêt à l'afficher. */
const firstPage = new Promise<void>((resolve) => {
  if (router.state.initialized) return resolve()
  const stop = router.subscribe((state) => {
    if (!state.initialized) return
    stop()
    resolve()
  })
})

const steps: BootStep[] = [
  { weight: 3, task: firstPage },
  { weight: 2, task: Promise.all([document.fonts.load('400 1em Anton'), document.fonts.load('400 1em "Inter Variable"')]) },
]

if (window.location.pathname === '/') {
  // Accueil : données et visuel principal chargés EN PARALLÈLE du code de la page, pour s'ouvrir sur un écran complet
  const home = queryClient.fetchQuery(homeQuery(currentLanguage()))
  steps.push({ weight: 2, task: home })
  steps.push({
    weight: 3,
    task: home.then(
      (h) => decodeImage((h.hero.type === 'VIDEO' ? h.hero.posterUrl : h.hero.mediaUrl) || FALLBACK_HERO),
      () => decodeImage(FALLBACK_HERO),
    ),
  })
}

runLoader(steps, prefetchWhenIdle)
