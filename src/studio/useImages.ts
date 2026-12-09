import { useEffect, useState } from 'react'

/** Cache global des images décodées : mockups et designs ne sont téléchargés qu'une fois par session. */
const cache = new Map<string, Promise<HTMLImageElement>>()

export function loadImage(url: string): Promise<HTMLImageElement> {
  let promise = cache.get(url)
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      const img = new Image()
      // Même origine en pratique ; anonymous évite de « salir » le canvas (export PNG impossible sinon)
      img.crossOrigin = 'anonymous'
      img.decoding = 'async'
      img.onload = () => resolve(img)
      img.onerror = () => {
        cache.delete(url)
        reject(new Error(`Image failed to load: ${url}`))
      }
      img.src = url
    })
    cache.set(url, promise)
  }
  return promise
}

/** Charge un ensemble d'URL ; `ready` passe à true quand toutes sont disponibles. */
export function useImages(urls: (string | undefined)[]): { images: Map<string, HTMLImageElement>; ready: boolean } {
  const key = urls.filter(Boolean).sort().join('|')
  const [state, setState] = useState<{ key: string; images: Map<string, HTMLImageElement> }>({ key: '', images: new Map() })

  useEffect(() => {
    let cancelled = false
    const list = key ? key.split('|') : []
    void Promise.allSettled(list.map((u) => loadImage(u).then((img) => [u, img] as const))).then((results) => {
      if (cancelled) return
      const images = new Map<string, HTMLImageElement>()
      results.forEach((r) => r.status === 'fulfilled' && images.set(r.value[0], r.value[1]))
      setState({ key, images })
    })
    return () => {
      cancelled = true
    }
  }, [key])

  return { images: state.images, ready: state.key === key }
}
