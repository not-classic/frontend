import { AnimatePresence } from 'framer-motion'
import { useEffect } from 'react'
import { useLocation, useOutlet } from 'react-router-dom'
import { CartDrawer } from '@/components/cart/CartDrawer'
import { useCartTranslation } from '@/components/cart/useCartTranslation'
import { Cursor } from '@/components/motion/Cursor'
import { PageTransition } from '@/components/motion/PageTransition'
import { ScrollProgress } from '@/components/motion/ScrollProgress'
import { scrollToTop, startSmoothScroll } from '@/components/motion/smoothScroll'
import { Footer } from './Footer'
import { Header } from './Header'

export function Layout() {
  const location = useLocation()
  const outlet = useOutlet()

  useEffect(() => startSmoothScroll(), [])
  useCartTranslation()

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollProgress />
      <Cursor />
      <Header />
      <main id="main" className="flex-1">
        {/* La nouvelle page démarre en haut une fois le rideau de sortie fermé */}
        <AnimatePresence mode="wait" initial={false} onExitComplete={scrollToTop}>
          <PageTransition key={location.pathname}>{outlet}</PageTransition>
        </AnimatePresence>
      </main>
      <Footer />
      <CartDrawer />
    </div>
  )
}
