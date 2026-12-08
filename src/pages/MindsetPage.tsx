import { useTranslation } from 'react-i18next'
import { PageIntro } from '@/components/layout/PageIntro'

export default function MindsetPage() {
  const { t } = useTranslation()
  return <PageIntro eyebrow={t('brand.tagline')} title={t('mindset.title')} intro={t('mindset.intro')} />
}
