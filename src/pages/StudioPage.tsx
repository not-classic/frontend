import { useTranslation } from 'react-i18next'
import { PageIntro } from '@/components/layout/PageIntro'

/** Le canvas Konva (face/dos, zones, zoom, export PNG) arrive au Sprint 2 ; chargé uniquement sur cette route. */
export default function StudioPage() {
  const { t } = useTranslation()
  return (
    <PageIntro eyebrow={t('common.comingSoon')} title={t('studio.title')} intro={t('studio.intro')} />
  )
}
