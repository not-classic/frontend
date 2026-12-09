import type { NavigateFunction } from 'react-router-dom'
import type { StartedPayment } from '@/lib/api/checkout'

/**
 * Widget de paiement FedaPay (Checkout.js) : le paiement s'ouvre par-dessus le site au lieu d'une redirection.
 * Clé PUBLIQUE uniquement (VITE_FEDAPAY_PUBLIC_KEY, faite pour le navigateur) ; la transaction et son montant sont
 * créés par le serveur, qui revérifie toujours le statut et le montant auprès de FedaPay avant de valider.
 * Sans clé publique, ou si le script ne se charge pas : redirection vers la page de paiement hébergée.
 */
const SCRIPT_URL = 'https://cdn.fedapay.com/checkout.js?v=1.1.7'

interface FedaPayWidget {
  open: () => void
}

interface FedaPayGlobal {
  init: (options: Record<string, unknown>) => FedaPayWidget
  CHECKOUT_COMPLETED: number
  DIALOG_DISMISSED: number
}

declare global {
  interface Window {
    FedaPay?: FedaPayGlobal
  }
}

const PUBLIC_KEY = (import.meta.env.VITE_FEDAPAY_PUBLIC_KEY as string | undefined)?.trim() ?? ''
const ENVIRONMENT = (import.meta.env.VITE_FEDAPAY_ENVIRONMENT as string | undefined)?.trim() || 'sandbox'

export const fedaPayWidgetEnabled = PUBLIC_KEY.length > 0

let loading: Promise<FedaPayGlobal> | null = null

function loadCheckout(): Promise<FedaPayGlobal> {
  if (window.FedaPay) return Promise.resolve(window.FedaPay)
  loading ??= new Promise<FedaPayGlobal>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => (window.FedaPay ? resolve(window.FedaPay) : reject(new Error('FedaPay unavailable')))
    script.onerror = () => {
      loading = null
      reject(new Error('FedaPay script failed to load'))
    }
    document.head.appendChild(script)
  })
  return loading
}

/** Ouvre le widget sur la transaction existante ; se résout à la fermeture (payé ou non : le serveur tranche). */
function openWidget(transactionId: number, locale: string): Promise<void> {
  return loadCheckout().then(
    (FedaPay) =>
      new Promise<void>((resolve) => {
        const widget = FedaPay.init({
          public_key: PUBLIC_KEY,
          environment: ENVIRONMENT,
          locale: locale === 'en' ? 'en' : 'fr',
          transaction: { id: transactionId },
          onComplete: () => resolve(),
        })
        widget.open()
      }),
  )
}

/**
 * Suite d'un paiement initié : widget FedaPay si possible, sinon page du prestataire (ou simulateur en dev),
 * sinon (paiement à la livraison) directement la page de la commande.
 */
export async function continuePayment(payment: StartedPayment, orderNumber: string, navigate: NavigateFunction, locale: string) {
  const orderPage = `/commande/${orderNumber}`
  const transactionId = Number(payment.providerReference)
  if (payment.provider === 'fedapay' && fedaPayWidgetEnabled && Number.isFinite(transactionId)) {
    try {
      await openWidget(transactionId, locale)
      navigate(orderPage)
      return
    } catch {
      // Script bloqué ou indisponible : on bascule sur la page hébergée
    }
  }
  if (payment.paymentUrl) {
    const url = new URL(payment.paymentUrl, window.location.origin)
    if (url.origin === window.location.origin) navigate(url.pathname)
    else window.location.assign(url.toString())
    return
  }
  navigate(orderPage)
}
