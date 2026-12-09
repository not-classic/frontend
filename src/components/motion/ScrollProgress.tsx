import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion'

/** Fine barre rouge en haut de l'écran : progression de lecture de la page. */
export function ScrollProgress() {
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 })
  if (reduce) return null
  return <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[70] h-[2px] origin-left bg-signal" style={{ scaleX }} />
}
