import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import { Price } from '@/components/shop/Price'
import { fakeGatewayApi } from '@/lib/api/checkout'
import { toProblem } from '@/lib/api/client'

/**
 * Page de paiement du prestataire SIMULÉ (développement uniquement) : remplace la page Orange Money / carte
 * tant que les clés sandbox ne sont pas configurées. Valider ou refuser envoie un webhook signé à l'API.
 */
export default function FakePaymentPage() {
  const { reference = '' } = useParams()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const tx = useQuery({ queryKey: ['fake-payment', reference], queryFn: () => fakeGatewayApi.get(reference), retry: false })
  const decide = useMutation({
    mutationFn: (decision: 'approve' | 'decline') => fakeGatewayApi.decide(reference, decision),
    onSuccess: (r) => navigate(new URL(r.returnUrl, window.location.origin).pathname),
  })

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f3f3f0] px-5 py-32 text-[#111]">
      <div className="w-full max-w-md border border-[#ddd] bg-white p-8 shadow-sm">
        <p className="mb-6 bg-[#fff4d6] px-3 py-2 text-xs font-semibold text-[#7a5600]">{t('fakePayment.banner')}</p>
        {tx.isPending && <div className="h-40 animate-pulse bg-[#eee]" />}
        {tx.isError && <p className="text-sm text-[#b00020]">{toProblem(tx.error).detail}</p>}
        {tx.data && (
          <>
            <p className="text-xs uppercase tracking-widest text-[#777]">{t(`checkout.methods.${tx.data.method}`)}</p>
            <p className="mt-2 text-sm text-[#555]">
              {t('fakePayment.merchant')} · {tx.data.orderNumber}
            </p>
            <Price money={tx.data.amount} className="mt-4 block font-display text-5xl" />
            {tx.data.outcome === 'PENDING' ? (
              <div className="mt-8 grid gap-3">
                <button
                  type="button"
                  disabled={decide.isPending}
                  onClick={() => decide.mutate('approve')}
                  className="h-12 bg-[#111] text-sm font-bold uppercase tracking-wider text-white disabled:opacity-50"
                >
                  {t('fakePayment.approve')}
                </button>
                <button
                  type="button"
                  disabled={decide.isPending}
                  onClick={() => decide.mutate('decline')}
                  className="h-12 border border-[#111] text-sm font-bold uppercase tracking-wider disabled:opacity-50"
                >
                  {t('fakePayment.decline')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate(new URL(tx.data.returnUrl, window.location.origin).pathname)}
                className="mt-8 h-12 w-full bg-[#111] text-sm font-bold uppercase tracking-wider text-white"
              >
                {t('fakePayment.back')}
              </button>
            )}
            {decide.isError && <p className="mt-4 text-sm text-[#b00020]">{toProblem(decide.error).detail}</p>}
          </>
        )}
      </div>
    </div>
  )
}
