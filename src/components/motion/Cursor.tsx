import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import { useEffect, useState } from 'react'

/**
 * Curseur de marque (souris uniquement) : un point qui suit avec inertie, grossit sur les éléments cliquables
 * et affiche un libellé sur les zones marquées data-cursor="…" (ex. « VOIR » sur une carte produit).
 * Le curseur système reste visible : c'est un accompagnement visuel, jamais un remplacement.
 */
export function Cursor() {
  const reduce = useReducedMotion()
  const [enabled, setEnabled] = useState(false)
  const [state, setState] = useState<{ active: boolean; label?: string }>({ active: false })
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const sx = useSpring(x, { stiffness: 500, damping: 40, mass: 0.4 })
  const sy = useSpring(y, { stiffness: 500, damping: 40, mass: 0.4 })

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)')
    const update = () => setEnabled(fine.matches && !reduce)
    update()
    fine.addEventListener('change', update)
    return () => fine.removeEventListener('change', update)
  }, [reduce])

  useEffect(() => {
    if (!enabled) return
    const move = (e: PointerEvent) => {
      x.set(e.clientX)
      y.set(e.clientY)
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-cursor], a, button, [role="button"], input, select, textarea')
      const label = target?.dataset.cursor
      setState((s) => (s.active === Boolean(target) && s.label === label ? s : { active: Boolean(target), label }))
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [enabled, x, y])

  if (!enabled) return null
  const size = state.label ? 84 : state.active ? 44 : 10
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[80] flex items-center justify-center rounded-full mix-blend-difference"
      style={{ x: sx, y: sy, translateX: '-50%', translateY: '-50%', backgroundColor: '#ffffff' }}
      animate={{ width: size, height: size }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
    >
      {state.label && <span className="label text-[0.6rem] text-ink">{state.label}</span>}
    </motion.div>
  )
}
