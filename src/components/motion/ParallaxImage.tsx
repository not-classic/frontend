import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useRef, type ImgHTMLAttributes } from 'react'

interface Props extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'style'> {
  /** Amplitude du déplacement vertical, en % de la hauteur. */
  strength?: number
  /** Révélation par rideau (clip-path) à l'entrée dans l'écran. */
  reveal?: boolean
  wrapperClassName?: string
}

/** Image en parallaxe dans son cadre (légèrement agrandie pour ne jamais montrer de bord), révélée en rideau. */
export function ParallaxImage({ strength = 10, reveal = true, wrapperClassName = '', className = '', alt = '', ...img }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [`-${strength}%`, `${strength}%`])
  return (
    <motion.div
      ref={ref}
      className={`relative overflow-hidden ${wrapperClassName}`}
      initial={reduce || !reveal ? false : { clipPath: 'inset(100% 0% 0% 0%)' }}
      whileInView={reduce || !reveal ? undefined : { clipPath: 'inset(0% 0% 0% 0%)' }}
      viewport={{ once: true, margin: '-10% 0px' }}
      transition={{ duration: 1.3, ease: [0.76, 0, 0.24, 1] }}
    >
      <motion.img
        {...(img as object)}
        alt={alt}
        style={reduce ? undefined : { y, scale: 1 + strength / 50 }}
        className={`h-full w-full object-cover ${className}`}
      />
    </motion.div>
  )
}
