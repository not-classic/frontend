import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'

const EASE = [0.76, 0, 0.24, 1] as const

/**
 * Transition « rideau » entre les pages : un panneau noir frappé du rouge NOT CLASSIC monte pour couvrir
 * l'ancienne page, puis se retire par le haut sur la nouvelle. Simple fondu si animations réduites.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion()
  if (reduce) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
        {children}
      </motion.div>
    )
  }
  return (
    <>
      {children}
      {/* Entrée : le rideau quitte l'écran par le haut */}
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[60] origin-top bg-ink"
        initial={{ scaleY: 1 }}
        animate={{ scaleY: 0 }}
        exit={{ scaleY: 0 }}
        transition={{ duration: 0.65, ease: EASE, delay: 0.05 }}
      >
        <span className="absolute inset-x-0 bottom-0 h-[3px] bg-signal" />
      </motion.div>
      {/* Sortie : le rideau monte depuis le bas pour couvrir la page quittée */}
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[60] origin-bottom bg-ink"
        initial={{ scaleY: 0 }}
        animate={{ scaleY: 0 }}
        exit={{ scaleY: 1 }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <span className="absolute inset-x-0 top-0 h-[3px] bg-signal" />
      </motion.div>
    </>
  )
}
