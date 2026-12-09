import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { accountApi, loadScript, newNonce, useProviders } from '@/lib/api/account'
import { toProblem } from '@/lib/api/client'
import type { AuthResponse } from '@/lib/api/types'

/* Types minimaux des SDK officiels chargés à la demande */
interface GoogleId {
  initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; nonce?: string; ux_mode?: 'popup'; use_fedcm_for_prompt?: boolean }) => void
  renderButton: (el: HTMLElement, o: Record<string, string | number>) => void
}
interface AppleAuth {
  init: (o: { clientId: string; scope: string; redirectURI: string; usePopup: boolean; nonce?: string; state?: string }) => void
  signIn: () => Promise<{ authorization: { id_token: string }; user?: { name?: { firstName?: string; lastName?: string } } }>
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
    AppleID?: { auth: AppleAuth }
  }
}

const GOOGLE_SDK = 'https://accounts.google.com/gsi/client'
const APPLE_SDK = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'

interface Props {
  onSuccess: (auth: AuthResponse) => void
  onError: (message: string) => void
}

/**
 * « Continuer avec Google / Apple » : connexion sans mot de passe. Le fournisseur renvoie un jeton d'identité
 * signé que l'API vérifie (signature, audience, expiration, nonce) avant d'ouvrir la session.
 */
export function SocialButtons({ onSuccess, onError }: Props) {
  const { t } = useTranslation()
  const providers = useProviders()
  const google = providers.data?.google
  const apple = providers.data?.apple

  if (providers.isPending) return <div className="h-12 animate-pulse bg-ink-soft" />
  if (!google && !apple) {
    // En développement, on explique comment activer les boutons ; en production, rien ne s'affiche
    return import.meta.env.DEV ? (
      <p className="border border-dashed border-ink-line p-4 text-xs text-mute">{t('account.socialNotConfigured')}</p>
    ) : null
  }
  return (
    <div className="flex flex-col gap-3">
      {google && <GoogleButton clientId={google.clientId} onSuccess={onSuccess} onError={onError} />}
      {apple && <AppleButton clientId={apple.clientId} redirectUri={apple.redirectUri ?? window.location.origin} onSuccess={onSuccess} onError={onError} />}
    </div>
  )
}

function GoogleButton({ clientId, onSuccess, onError }: { clientId: string } & Props) {
  const { t, i18n } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const nonce = newNonce()
    loadScript(GOOGLE_SDK)
      .then(() => {
        if (cancelled || !ref.current || !window.google) return
        window.google.accounts.id.initialize({
          client_id: clientId,
          nonce,
          ux_mode: 'popup',
          use_fedcm_for_prompt: true,
          callback: ({ credential }) => {
            accountApi
              .oauth('google', { idToken: credential, nonce })
              .then(onSuccess)
              .catch((e) => onError(toProblem(e).detail ?? t('common.error')))
          },
        })
        // Bouton officiel Google (exigé par leurs règles de marque), aux couleurs sombres du site
        window.google.accounts.id.renderButton(ref.current, {
          theme: 'filled_black',
          size: 'large',
          shape: 'rectangular',
          text: 'continue_with',
          logo_alignment: 'center',
          width: Math.min(400, ref.current.offsetWidth || 320),
          locale: i18n.resolvedLanguage ?? 'fr',
        })
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [clientId, i18n.resolvedLanguage, onError, onSuccess, t])

  return failed ? <p className="text-xs text-signal">{t('account.providerUnavailable', { provider: 'Google' })}</p> : <div ref={ref} className="min-h-11 w-full" />
}

function AppleButton({ clientId, redirectUri, onSuccess, onError }: { clientId: string; redirectUri: string } & Props) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)

  const signIn = async () => {
    setBusy(true)
    try {
      await loadScript(APPLE_SDK)
      if (!window.AppleID) throw new Error('Apple SDK unavailable')
      const nonce = newNonce()
      window.AppleID.auth.init({ clientId, scope: 'name email', redirectURI: redirectUri, usePopup: true, nonce })
      const result = await window.AppleID.auth.signIn()
      // Apple ne transmet le nom qu'à la toute première connexion
      const auth = await accountApi.oauth('apple', {
        idToken: result.authorization.id_token,
        nonce,
        firstName: result.user?.name?.firstName,
        lastName: result.user?.name?.lastName,
      })
      onSuccess(auth)
    } catch (e) {
      const cancelled = (e as { error?: string })?.error === 'popup_closed_by_user'
      if (!cancelled) onError(toProblem(e).detail ?? t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void signIn()}
      disabled={busy}
      className="flex h-11 w-full items-center justify-center gap-3 bg-paper text-sm font-semibold text-ink transition-opacity hover:opacity-90 disabled:opacity-50"
    >
      <svg aria-hidden viewBox="0 0 17 20" className="h-5 w-4 fill-current">
        <path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.5 4.8 1.9 5.8 1 7.4c-1.8 3.2-.5 7.9 1.3 10.5.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.9 3.4-.9s2 .9 3.4.8c1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.9-1.1-2.9-4.2zM11.6 3c.7-.9 1.2-2.1 1.1-3.3-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.2 1.1.1 2.3-.6 3-1.5z" />
      </svg>
      {t('account.continueWithApple')}
    </button>
  )
}
