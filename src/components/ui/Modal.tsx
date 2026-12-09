import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { lockScroll, unlockScroll } from '@/components/motion/smoothScroll'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** « panel » : tiroir latéral (filtres) ; « center » : boîte centrée ; « full » : plein écran (lightbox). */
  variant?: 'panel' | 'center' | 'full'
}

/** Dialogue accessible : focus déplacé à l'ouverture et restauré à la fermeture, Échap, clic hors zone. */
export function Modal({ open, onClose, title, children, variant = 'center' }: ModalProps) {
  const { t } = useTranslation()
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  // Ref : un onClose recréé à chaque rendu du parent ne doit pas relancer l'effet (vol de focus)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    dialogRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
      if (e.key === 'Tab' && dialogRef.current) {
        // Piège de focus minimal : on boucle dans le dialogue
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
        )
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (!first || !last) return
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    lockScroll()
    return () => {
      document.removeEventListener('keydown', onKey)
      unlockScroll()
      previous?.focus()
    }
  }, [open])

  const layout = {
    panel: 'fixed inset-y-0 right-0 w-full max-w-md overflow-y-auto bg-ink p-6 md:p-10',
    center: 'fixed left-1/2 top-1/2 max-h-[90dvh] w-[calc(100%-2.5rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto bg-ink p-6 md:p-10',
    full: 'fixed inset-0 bg-ink',
  }[variant]

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]">
          <motion.div
            className="absolute inset-0 bg-black/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            data-lenis-prevent
            className={`${layout} outline-none`}
            initial={variant === 'panel' ? { x: '100%' } : { opacity: 0 }}
            animate={variant === 'panel' ? { x: 0 } : { opacity: 1 }}
            exit={variant === 'panel' ? { x: '100%' } : { opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className={`flex items-center justify-between ${variant === 'full' ? 'absolute inset-x-0 top-0 z-10 p-5' : 'mb-8'}`}>
              <h2 id={titleId} className={variant === 'full' ? 'sr-only' : 'text-3xl'}>
                {title}
              </h2>
              <button type="button" onClick={onClose} className="label ml-auto hover:text-signal">
                {t('common.close')}
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
