import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  wrap,
} from 'framer-motion'
import { useRef } from 'react'

interface Props {
  items: string[]
  /** Vitesse de base en % de piste par seconde. */
  speed?: number
  className?: string
}

/**
 * Bandeau typographique infini piloté par le défilement : il accélère avec la vitesse de scroll,
 * change de sens quand on remonte et s'incline légèrement (skew) — figé si animations réduites.
 */
export function Marquee({ items, speed = 3, className = '' }: Props) {
  const reduce = useReducedMotion()
  const baseX = useMotionValue(0)
  const { scrollY } = useScroll()
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 })
  const factor = useTransform(velocity, [0, 1000], [0, 5], { clamp: false })
  const skew = useTransform(velocity, [-2000, 2000], [8, -8])
  const direction = useRef(1)
  const x = useTransform(baseX, (v) => `${wrap(-50, 0, v)}%`)

  useAnimationFrame((_, delta) => {
    if (reduce) return
    const f = factor.get()
    if (f < 0) direction.current = -1
    else if (f > 0) direction.current = 1
    baseX.set(baseX.get() - direction.current * speed * (delta / 1000) * (1 + Math.abs(f)))
  })

  const line = items.map((item, i) => (
    <span key={i} className="flex items-center gap-[0.4em] pr-[0.4em]">
      {item}
      <span aria-hidden className="text-signal">✕</span>
    </span>
  ))
  return (
    <div
      // Marge haute : les accents des capitales (Ê, É) ne sont pas rognés
      className={`-mt-[0.18em] overflow-hidden whitespace-nowrap pt-[0.18em] ${className}`}
      aria-label={items.join(' — ')}
      role="marquee"
    >
      <motion.div aria-hidden className="flex w-max" style={reduce ? undefined : { x, skewX: skew }}>
        <div className="flex">{line}</div>
        <div className="flex">{line}</div>
      </motion.div>
    </div>
  )
}
