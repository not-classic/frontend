import { useEffect } from 'react'
import { useLang } from '@/i18n/live'
import { checkoutApi, toLineRequests, type QuoteLine } from '@/lib/api/checkout'
import { lineGroup, useCartStore, type LocalCartLine } from '@/stores/cartStore'

/** Textes d'une ligne à partir du devis serveur, dont `detail` vaut « couleur · taille » ou « date · + article · taille ». */
function texts(line: LocalCartLine, quote: QuoteLine) {
  const [first, second] = (quote.detail ?? '').split(' · ')
  return {
    name: quote.name,
    colorName: first || line.colorName,
    ...(line.includedItem && second ? { includedItem: second.replace(/^\+ /, '') } : {}),
  }
}

/**
 * Le panier mémorise ses textes dans la langue du moment de l'ajout : au changement de langue, on les redemande au
 * serveur (le devis renvoie les noms traduits) et on remplace les lignes sur place.
 */
export function useCartTranslation(): void {
  const lang = useLang()
  const lines = useCartStore((s) => s.lines)

  useEffect(() => {
    const stale = lines.filter((l) => l.lang !== lang)
    if (stale.length === 0) return
    let cancelled = false
    const load = async (group: LocalCartLine[], tickets: boolean) => {
      if (group.length === 0) return
      const body = { lines: toLineRequests(group), country: 'BF' }
      const quote = await (tickets ? checkoutApi.quoteTickets(body) : checkoutApi.quote(body))
      if (cancelled) return
      const known = quote.lines.filter((q) => q.issue !== 'UNKNOWN' && group[q.index])
      if (known.length > 0) useCartStore.getState().translate(lang, Object.fromEntries(known.map((q) => [group[q.index]!.key, texts(group[q.index]!, q)])))
    }
    // Échec réseau : on garde les textes actuels, la prochaine ouverture du site réessaiera
    void load(stale.filter((l) => lineGroup(l) === 'items'), false).catch(() => undefined)
    void load(stale.filter((l) => lineGroup(l) === 'tickets'), true).catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [lang, lines])
}
