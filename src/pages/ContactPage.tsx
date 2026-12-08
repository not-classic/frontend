import { useTranslation } from 'react-i18next'
import { PageIntro } from '@/components/layout/PageIntro'

export default function ContactPage() {
  const { t } = useTranslation()
  return <PageIntro eyebrow={t('common.comingSoon')} title={t('contact.title')} intro={t('contact.intro')} />
}
