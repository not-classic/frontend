import { useMutation } from '@tanstack/react-query'
import jsQR from 'jsqr'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { formatEventDate } from '@/lib/api/events'
import { ticketsAdminApi, type Verification, type VerificationResult } from '@/lib/api/ticketsAdmin'
import { Button, ProblemBanner, Section, TextInput } from './ui'

/** Statut du contrôle : couleur + icône + libellé (jamais la couleur seule). */
const RESULTS: Record<VerificationResult, { label: string; hint: string; tone: 'ok' | 'warn' | 'ko'; icon: string }> = {
  VALID: { label: 'Billet valide', hint: 'Vérifie l’identité du titulaire puis valide l’entrée.', tone: 'ok', icon: '✓' },
  CHECKED_IN: { label: 'Entrée validée', hint: 'Le billet ne pourra plus être utilisé.', tone: 'ok', icon: '✓' },
  RESERVED: { label: 'Réservation non payée', hint: 'Paiement pas encore validé : entrée refusée. Si la preuve a été reçue, valide le paiement dans Commandes.', tone: 'ko', icon: '!' },
  ALREADY_USED: { label: 'Déjà utilisé', hint: 'Ce billet a déjà servi : entrée refusée.', tone: 'ko', icon: '!' },
  CANCELLED: { label: 'Billet annulé', hint: 'Commande remboursée : entrée refusée.', tone: 'ko', icon: '×' },
  FORGED: { label: 'QR code falsifié', hint: 'La signature ne correspond pas : ce n’est pas un billet NOT CLASSIC.', tone: 'ko', icon: '×' },
  UNKNOWN: { label: 'Billet inconnu', hint: 'Aucun billet ne correspond à cet identifiant.', tone: 'warn', icon: '?' },
}

const TONES = {
  ok: 'border-emerald-500 bg-emerald-500/10 text-emerald-300',
  warn: 'border-amber-400 bg-amber-400/10 text-amber-200',
  ko: 'border-signal bg-signal/15 text-signal',
}

interface BarcodeDetectorLike {
  detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>
}

/**
 * Contrôle à l'entrée des événements : scan du QR code à la caméra (détecteur natif du navigateur, sinon jsQR)
 * ou saisie de l'identifiant NCT-XXXX-XXXX. Le serveur vérifie la signature et l'état ; l'entrée se valide une fois.
 */
export default function TicketCheckPage() {
  const [input, setInput] = useState('')
  const [lastInput, setLastInput] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)

  const verify = useMutation({ mutationFn: (value: string) => ticketsAdminApi.verify(value) })
  const checkIn = useMutation({ mutationFn: (value: string) => ticketsAdminApi.checkIn(value) })

  const run = useCallback(
    (value: string) => {
      const v = value.trim()
      if (!v) return
      setLastInput(v)
      checkIn.reset()
      verify.mutate(v)
    },
    [checkIn, verify],
  )

  const submit = (e: FormEvent) => {
    e.preventDefault()
    run(input)
  }

  const result: Verification | undefined = checkIn.data ?? verify.data
  const next = () => {
    verify.reset()
    checkIn.reset()
    setInput('')
    setLastInput(null)
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-4xl">Contrôle des billets</h1>
        <p className="mt-2 text-sm text-mute">Scanne le QR code du billet ou saisis son identifiant. Un billet ne permet qu’une seule entrée.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Scanner le QR code" actions={<Button variant={scanning ? 'ghost' : 'primary'} onClick={() => setScanning((s) => !s)}>{scanning ? 'Arrêter' : 'Activer la caméra'}</Button>}>
          {scanning ? (
            <Scanner paused={verify.isPending || Boolean(result)} onCode={run} />
          ) : (
            <p className="text-sm text-mute">La caméra arrière du téléphone est utilisée. Le navigateur demandera l’autorisation (HTTPS requis hors localhost).</p>
          )}
        </Section>

        <Section title="Saisir l’identifiant">
          <form onSubmit={submit} className="flex gap-2">
            <TextInput
              value={input}
              onChange={(e) => setInput(e.target.value.toUpperCase())}
              placeholder="NCT-XXXX-XXXX"
              aria-label="Identifiant du billet"
              className="font-mono tracking-wider"
              autoComplete="off"
            />
            <Button type="submit" disabled={!input.trim() || verify.isPending}>Vérifier</Button>
          </form>
        </Section>
      </div>

      <ProblemBanner problem={verify.error ?? checkIn.error} />

      {result && (
        <section aria-live="assertive" className={`border-2 p-6 ${TONES[RESULTS[result.result].tone]}`}>
          <div className="flex items-center gap-4">
            <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-current text-3xl font-black">
              {RESULTS[result.result].icon}
            </span>
            <div>
              <p className="font-display text-4xl uppercase">{RESULTS[result.result].label}</p>
              <p className="text-sm text-paper/80">{RESULTS[result.result].hint}</p>
            </div>
          </div>

          {result.ticket && (
            <dl className="mt-6 grid gap-4 text-sm text-paper sm:grid-cols-2">
              <Info label="Événement" value={`${result.ticket.eventTitle} — ${formatEventDate(result.ticket.startsAt, 'fr')}`} />
              <Info label="Catégorie" value={result.ticket.tierName} />
              <Info label="Titulaire" value={result.ticket.holderName} strong />
              <Info label="Identifiant" value={result.ticket.code} mono />
              {result.ticket.includedItem && <Info label="Article à remettre" value={result.ticket.includedItem} strong />}
              {result.ticket.checkedInAt && <Info label="Entrée validée le" value={new Date(result.ticket.checkedInAt).toLocaleString('fr-FR')} />}
              <Info label="Vérification" value={result.signedQr ? 'QR code signé authentique' : 'Saisie manuelle : contrôler l’identité'} />
              {result.eventPast && <Info label="Attention" value="L’événement est terminé." strong />}
            </dl>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            {result.result === 'VALID' && lastInput && (
              <Button onClick={() => checkIn.mutate(lastInput)} disabled={checkIn.isPending}>
                Valider l’entrée
              </Button>
            )}
            <Button variant="ghost" onClick={next}>
              Billet suivant
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}

function Info({ label, value, strong, mono }: { label: string; value: string; strong?: boolean; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[0.65rem] font-bold uppercase tracking-wider text-mute">{label}</dt>
      <dd className={`mt-1 ${strong ? 'font-semibold' : ''} ${mono ? 'font-mono tracking-wider' : ''}`}>{value}</dd>
    </div>
  )
}

/** Caméra + décodage en continu ; s'arrête (sans couper la caméra) tant qu'un résultat est affiché. */
function Scanner({ paused, onCode }: { paused: boolean; onCode: (value: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState<string | null>(() =>
    typeof navigator !== 'undefined' && !navigator.mediaDevices ? 'Ce navigateur ne donne pas accès à la caméra (HTTPS requis).' : null,
  )
  const pausedRef = useRef(paused)
  const onCodeRef = useRef(onCode)

  useEffect(() => {
    pausedRef.current = paused
    onCodeRef.current = onCode
  }, [paused, onCode])

  useEffect(() => {
    let stream: MediaStream | null = null
    let frame = 0
    let stopped = false
    const Detector = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector
    const detector = Detector ? new Detector({ formats: ['qr_code'] }) : null

    const tick = async () => {
      if (stopped) return
      const v = video.current
      if (v && v.readyState >= 2 && !pausedRef.current) {
        let value: string | null = null
        if (detector) {
          const codes = await detector.detect(v).catch(() => [])
          value = codes[0]?.rawValue ?? null
        } else if (canvas.current) {
          const c = canvas.current
          c.width = v.videoWidth
          c.height = v.videoHeight
          const ctx = c.getContext('2d', { willReadFrequently: true })
          if (ctx) {
            ctx.drawImage(v, 0, 0, c.width, c.height)
            const img = ctx.getImageData(0, 0, c.width, c.height)
            value = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data ?? null
          }
        }
        if (value) {
          pausedRef.current = true
          onCodeRef.current(value)
        }
      }
      frame = requestAnimationFrame(() => void tick())
    }

    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        stream = s
        if (video.current) {
          video.current.srcObject = s
          void video.current.play()
        }
        frame = requestAnimationFrame(() => void tick())
      })
      .catch(() => setError('Caméra indisponible ou refusée. Utilise la saisie de l’identifiant.'))

    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  if (error) return <p className="text-sm text-signal">{error}</p>
  return (
    <div className="relative aspect-square overflow-hidden bg-black">
      <video ref={video} muted playsInline className="h-full w-full object-cover" />
      <canvas ref={canvas} className="hidden" />
      <div aria-hidden className="pointer-events-none absolute inset-[18%] border-2 border-paper/80" />
      <p className="absolute inset-x-0 bottom-3 text-center text-xs text-paper/80">{paused ? 'Résultat affiché' : 'Cadre le QR code'}</p>
    </div>
  )
}
