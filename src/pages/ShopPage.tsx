import { useTranslation } from 'react-i18next'
import { PageIntro } from '@/components/layout/PageIntro'

export default function ShopPage() {
  const { t } = useTranslation()
  return (
    <PageIntro eyebrow={t('common.comingSoon')} title={t('shop.title')} intro={t('shop.intro')} />
  )
}
