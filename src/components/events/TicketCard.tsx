import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { formatEventDate } from '@/lib/api/events'
import type { Ticket } from '@/lib/api/checkout'

/**
 * Billet nominatif : QR code signé (à présenter à l'entrée) et identifiant lisible (contrôle manuel).
 * Fond clair autour du QR code : les lecteurs le lisent mieux, y compris écran au maximum de luminosité.
 */
export function TicketCard({ ticket }: { ticket: Ticket }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage ?? 'fr'
  const reserved = ticket.status === 'RESERVED'
  const inactive = ticket.status === 'USED' || ticket.status === 'CANCELLED'
  return (
    <article className={`grid overflow-hidden border border-ink-line sm:grid-cols-[minmax(0,1fr)_auto] ${inactive ? 'opacity-60' : ''}`}>
      <div className="flex flex-col p-6">
        <p className="label text-signal">
          {ticket.tierName}
          {reserved && <span className="ml-3 border border-amber-400/70 px-2 py-0.5 text-amber-300">{t('tickets.reservationBadge')}</span>}
        </p>
        <Link to={`/events/${ticket.eventSlug}`} className="mt-2 font-display text-3xl uppercase leading-none hover:text-signal md:text-4xl">
          {ticket.eventTitle}
        </Link>
        <p className="mt-3 text-sm first-letter:uppercase">{formatEventDate(ticket.startsAt, lang)}</p>
        <p className="text-sm text-mute">
          {ticket.venueName}, {ticket.city}
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="label text-[0.6rem] text-mute">{t('tickets.holder')}</dt>
            <dd className="mt-1">{ticket.holderName}</dd>
          </div>
          <div>
            <dt className="label text-[0.6rem] text-mute">{t('tickets.code')}</dt>
            <dd className="mt-1 font-mono text-base tracking-wider">{ticket.code}</dd>
          </div>
          {ticket.includedItem && (
            <div className="col-span-2">
              <dt className="label text-[0.6rem] text-mute">{t('tickets.included')}</dt>
              <dd className="mt-1 text-signal">{ticket.includedItem}</dd>
            </div>
          )}
        </dl>
        {reserved && <p className="mt-6 text-xs text-amber-200">{t('tickets.reservedNote')}</p>}
        {inactive && (
          <p className="label mt-6 text-signal">
            {ticket.status === 'USED'
              ? t('tickets.used', { date: ticket.checkedInAt ? new Date(ticket.checkedInAt).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR') : '' })
              : t('tickets.cancelled')}
          </p>
        )}
      </div>
      <div className={`flex items-center justify-center border-t border-dashed border-ink-line bg-paper p-5 sm:border-l sm:border-t-0 ${reserved ? 'opacity-60' : ''}`}>
        {ticket.qrImage ? (
          <img src={ticket.qrImage} alt={t('tickets.qrAlt', { code: ticket.code })} width={180} height={180} className="h-44 w-44 [image-rendering:pixelated]" />
        ) : (
          <span className="font-mono text-ink">{ticket.code}</span>
        )}
      </div>
    </article>
  )
}
