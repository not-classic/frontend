import { motion, useReducedMotion } from 'framer-motion'
import type { ElementType } from 'react'
import { useSiteReady } from '@/app/loader'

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
 * lecteurs d'écran (aria-label) ; les fragments visuels sont masqués pour eux. La révélation se rejoue quand le
 * texte change (changement de langue) et attend l'ouverture du loader pour ne pas se jouer derrière lui.
 */
export function SplitText({ text, as: Tag = 'h1', className, delay = 0, trigger = 'view', stagger = 0.06 }: Props) {
  const reduce = useReducedMotion()
  const ready = useSiteReady()
  const words = text.split(/\s+/).filter(Boolean)
  if (reduce) return <Tag className={className}>{text}</Tag>
  const play =
    trigger === 'mount'
      ? { animate: ready ? 'shown' : 'hidden' }
      : { whileInView: ready ? 'shown' : 'hidden', viewport: { once: true, margin: '-8% 0px' } }
  return (
    <Tag className={className} aria-label={text}>
      <motion.span key={text} aria-hidden initial="hidden" {...play} transition={{ staggerChildren: stagger, delayChildren: delay }} className="inline">
        {words.map((word, i) => (
          // Marge haute dans le masque : les accents des capitales (É, À) ne sont pas rognés
          <span key={`${word}-${i}`} className="-mt-[0.2em] inline-block overflow-hidden pb-[0.08em] pt-[0.2em] align-bottom">
            <motion.span
              className="inline-block will-change-transform"
              variants={{ hidden: { y: '125%', rotate: 4 }, shown: { y: '0%', rotate: 0 } }}
              transition={{ duration: 1.05, ease: EASE }}
            >
              {word}
              {i < words.length - 1 ? '\u00A0' : ''}
            </motion.span>
          </span>
        ))}
      </motion.span>
    </Tag>
  )
}
