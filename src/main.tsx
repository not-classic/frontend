import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { queryClient } from '@/app/queryClient'
import { dismissLoader } from '@/app/loader'
import { router } from '@/app/router'
import '@fontsource/anton/400.css'
import '@fontsource-variable/inter'
import '@/i18n'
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

// Le loader immersif (index.html) se retire quand l'application est montée et les polices prêtes
dismissLoader()
