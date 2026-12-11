import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PageIntro } from '@/components/layout/PageIntro'
import { usePageTitle } from '@/i18n/live'

export default function NotFoundPage() {
  const { t } = useTranslation()
  usePageTitle(t('notFound.title'))
  return (
    <PageIntro eyebrow="404" title={t('notFound.title')} intro={t('notFound.body')}>
      <Link to="/" className="btn-ghost mt-12">
        {t('notFound.back')}
      </Link>
    </PageIntro>
  )
}
