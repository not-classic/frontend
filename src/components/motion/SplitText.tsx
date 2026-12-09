import { motion, useReducedMotion } from 'framer-motion'
import type { ElementType } from 'react'

interface Props {
  text: string
  as?: ElementType
  className?: string
  /** Délai avant le premier mot (s). */
  delay?: number
  /** « mount » : joue au chargement (hero) ; « view » : à l'entrée dans l'écran. */
  trigger?: 'mount' | 'view'
  stagger?: number
}

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * Titre révélé mot par mot, chaque mot remontant de sous un masque. Le texte complet reste lisible par les
 * lecteurs d'écran (aria-label) ; les fragments visuels sont masqués pour eux.
 */
export function SplitText({ text, as: Tag = 'h1', className, delay = 0, trigger = 'view', stagger = 0.06 }: Props) {
  const reduce = useReducedMotion()
  const words = text.split(/\s+/).filter(Boolean)
  if (reduce) return <Tag className={className}>{text}</Tag>
  const play = trigger === 'mount' ? { animate: 'shown' } : { whileInView: 'shown', viewport: { once: true, margin: '-8% 0px' } }
  return (
    <Tag className={className} aria-label={text}>
      <motion.span aria-hidden initial="hidden" {...play} transition={{ staggerChildren: stagger, delayChildren: delay }} className="inline">
        {words.map((word, i) => (
          <span key={`${word}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <motion.span
              className="inline-block will-change-transform"
              variants={{ hidden: { y: '110%', rotate: 4 }, shown: { y: '0%', rotate: 0 } }}
              transition={{ duration: 1.05, ease: EASE }}
            >
              {word}
              {i < words.length - 1 ? ' ' : ''}
            </motion.span>
          </span>
        ))}
      </motion.span>
    </Tag>
  )
}
