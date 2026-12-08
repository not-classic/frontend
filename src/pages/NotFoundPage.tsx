import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PageIntro } from '@/components/layout/PageIntro'

export default function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <PageIntro eyebrow="404" title={t('notFound.title')} intro={t('notFound.body')}>
      <Link to="/" className="btn-ghost mt-12">
        {t('notFound.back')}
      </Link>
    </PageIntro>
  )
}
