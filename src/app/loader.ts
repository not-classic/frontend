/**
 * Sortie du loader immersif (index.html) : attend les polices et une durée minimale pour que l'animation
 * se lise, sans jamais bloquer plus de MAX_MS. N'existe qu'au chargement complet d'une page.
 */
const MIN_MS = 1100
const MAX_MS = 3000

export function dismissLoader(): void {
  const el = document.getElementById('nc-loader')
  if (!el) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const elapsed = performance.now()
  const minimum = reduce ? 0 : Math.max(0, MIN_MS - elapsed)
  const fontsReady = document.fonts?.ready ?? Promise.resolve()
  const timeout = new Promise((resolve) => setTimeout(resolve, MAX_MS))
  void Promise.race([Promise.all([fontsReady, new Promise((r) => setTimeout(r, minimum))]), timeout]).then(() => {
    el.classList.add('nc-out')
    el.setAttribute('aria-busy', 'false')
    window.setTimeout(() => el.remove(), reduce ? 320 : 950)
  })
}
