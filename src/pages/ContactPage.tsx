import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ParallaxImage } from '@/components/motion/ParallaxImage'
import { Reveal } from '@/components/motion/Reveal'
import { SplitText } from '@/components/motion/SplitText'
import { useLang, usePageTitle } from '@/i18n/live'
import { useContactDetails } from '@/lib/api/content'

/** CONTACT : coordonnées réelles, modifiables en back-office (Paramètres > contact.*). */
export default function ContactPage() {
  const { t } = useTranslation()
  const lang = useLang()
  const contact = useContactDetails()
  const [copied, setCopied] = useState(false)
  usePageTitle(t('contact.title'))

  const digits = contact.phone.replace(/\D/g, '')
  const country = new Intl.DisplayNames([lang], { type: 'region' }).of(contact.country) ?? contact.country
  const copy = () =>
    void navigator.clipboard.writeText(contact.phone).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    })

  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[1.2fr_1fr]">
      <section className="px-5 pb-20 pt-32 md:px-10 md:pb-28 md:pt-44 xl:pl-[max(2.5rem,calc((100vw-96rem)/2+2.5rem))]">
        <p className="label mb-6 text-signal">{t('contact.eyebrow')}</p>
        <SplitText text={t('contact.title')} className="text-7xl md:text-9xl" trigger="mount" delay={0.1} />
        <p className="mt-8 max-w-md text-lg text-mute">{t('contact.intro')}</p>

        <Reveal delay={0.1} className="mt-14">
          <p className="label text-mute">{t('contact.phone')} · WhatsApp</p>
          <a href={`tel:+${digits}`} className="mt-3 block font-display text-[clamp(2.4rem,9.5vw,5.5rem)] leading-none tabular-nums transition-colors hover:text-signal">
            {contact.phone}
          </a>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={`https://wa.me/${digits}?text=${encodeURIComponent(t('contact.whatsappMessage'))}`}
              target="_blank"
              rel="noreferrer"
              className="btn-signal"
            >
              {t('contact.whatsapp')}
            </a>
            <a href={`tel:+${digits}`} className="btn-ghost">{t('contact.call')}</a>
            <button type="button" onClick={copy} className="label px-3 text-mute transition-colors hover:text-paper">
              <span aria-live="polite">{copied ? t('contact.copied') : t('contact.copy')}</span>
            </button>
          </div>
        </Reveal>

        <Reveal delay={0.15}>
          <dl className="mt-16 grid gap-10 border-t border-ink-line pt-10 sm:grid-cols-2">
            <Info label={t('contact.name')}>{contact.name}</Info>
            <Info label={t('contact.where')}>
              {contact.areas.join(' & ')}
              <span className="mt-1 block font-sans text-base normal-case tracking-normal text-mute">
                {contact.city}, {country}
              </span>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${contact.areas[0]}, ${contact.city}`)}`}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block border-b border-signal font-sans text-sm normal-case tracking-normal hover:text-signal"
              >
                {t('contact.mapLink')}
              </a>
            </Info>
            {(contact.instagram || contact.tiktok) && (
              <Info label={t('contact.follow')}>
                <span className="flex gap-6">
                  {contact.instagram && <a href={contact.instagram} target="_blank" rel="noreferrer" className="hover:text-signal">Instagram</a>}
                  {contact.tiktok && <a href={contact.tiktok} target="_blank" rel="noreferrer" className="hover:text-signal">TikTok</a>}
                </span>
              </Info>
            )}
          </dl>
        </Reveal>
      </section>

      {/* La photo montre l'enseigne avec ce même numéro */}
      <div className="relative h-[75dvh] md:sticky md:top-0 md:h-dvh">
        <ParallaxImage src="/brand/lookbook/street.webp" alt={t('contact.imageAlt')} wrapperClassName="h-full" className="object-[68%_30%]" strength={6} />
        {/* Assombrit le haut de la photo : le menu reste lisible */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink/90 to-transparent" />
      </div>
    </div>
  )
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="label text-mute">{label}</dt>
      <dd className="mt-3 font-display text-3xl uppercase leading-tight">{children}</dd>
    </div>
  )
}
