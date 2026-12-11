import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

/** Libellé court qui « roule » vers sa nouvelle valeur quand le texte change (changement de langue en direct). */
export function RollText({ text, className = '' }: { text: string; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return <span className={className}>{text}</span>
  return (
    <span className={`relative inline-flex overflow-hidden ${className}`}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={text}
          className="inline-block whitespace-nowrap"
          initial={{ y: '110%' }}
          animate={{ y: '0%' }}
          exit={{ y: '-110%' }}
          transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
