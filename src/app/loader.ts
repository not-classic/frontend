import { useSyncExternalStore } from 'react'

/**
 * Loader d'ouverture (index.html) piloté par de VRAIES étapes : code, polices, page, données, visuel principal.
 * Aucune durée minimale : dès que tout est prêt, le rideau s'ouvre. Aucune étape ne peut bloquer plus de MAX_MS.
 */
interface LoaderBridge {
  set: (value: number) => void
  finish: (onOpen: () => void) => void
}
declare global {
  interface Window {
    __ncLoader?: LoaderBridge
  }
}

/** Part déjà acquise quand le JavaScript de l'application démarre. */
const BOOTED = 0.35
const MAX_MS = 4500

let ready = false
const listeners = new Set<() => void>()

function open() {
  if (ready) return
  ready = true
  listeners.forEach((l) => l())
}

/** true dès que le rideau s'ouvre : les animations d'entrée (hero, titres) démarrent à ce moment, pas derrière le loader. */
export function useSiteReady(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    () => ready,
  )
}

export interface BootStep {
  weight: number
  task: Promise<unknown>
}

export function runLoader(steps: BootStep[], onOpen?: () => void): void {
  const bridge = window.__ncLoader
  const done = () => {
    open()
    onOpen?.()
  }
  if (!bridge) return done()

  const total = steps.reduce((sum, s) => sum + s.weight, 0)
  let completed = 0
  bridge.set(BOOTED)
  const tracked = steps.map(({ weight, task }) =>
    task
      .catch(() => undefined) // une étape en échec (API coupée…) n'empêche jamais l'ouverture du site
      .then(() => {
        completed += weight
        bridge.set(BOOTED + (1 - BOOTED) * (completed / total))
      }),
  )
  const timeout = new Promise((resolve) => setTimeout(resolve, MAX_MS))
  void Promise.race([Promise.all(tracked), timeout]).then(() => bridge.finish(done))
}

/** Télécharge et décode une image avant de l'afficher. */
export function decodeImage(url: string): Promise<unknown> {
  const img = new Image()
  img.src = url
  return img.decode()
}
