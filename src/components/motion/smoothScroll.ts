import Lenis from 'lenis'

/**
 * Défilement fluide (Lenis) partagé par toute la boutique. Le défilement natif reste la source de vérité :
 * les effets liés au scroll (Framer Motion useScroll) fonctionnent à l'identique, et les lecteurs d'écran,
 * la recherche dans la page et le clavier ne sont pas affectés. Désactivé si l'utilisateur réduit les animations.
 */
let lenis: Lenis | null = null
let raf = 0
let locks = 0

export function startSmoothScroll(): () => void {
  if (lenis || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => undefined
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, smoothWheel: true })
  const loop = (time: number) => {
    lenis?.raf(time)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  return () => {
    cancelAnimationFrame(raf)
    lenis?.destroy()
    lenis = null
  }
}

/** Bloque le défilement de la page (modale, menu mobile) ; compteur pour les ouvertures imbriquées. */
export function lockScroll(): void {
  locks += 1
  lenis?.stop()
  document.documentElement.style.overflow = 'hidden'
}

export function unlockScroll(): void {
  locks = Math.max(0, locks - 1)
  if (locks === 0) {
    lenis?.start()
    document.documentElement.style.overflow = ''
  }
}

export function scrollToTop(): void {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
  else window.scrollTo({ top: 0 })
}
