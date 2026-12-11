import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Marquee } from '@/components/motion/Marquee'
import { ParallaxImage } from '@/components/motion/ParallaxImage'
import { Reveal } from '@/components/motion/Reveal'
import { ScrollHighlight } from '@/components/motion/ScrollHighlight'
import { SplitText } from '@/components/motion/SplitText'
import { useLang, usePageTitle } from '@/i18n/live'
import { useHome } from '@/lib/api/catalog'
import { useMindset } from '@/lib/api/content'

/** NOTRE MENTALITÉ : textes gérés côté serveur (blocs traduits), mis en scène au scroll. */
export default function MindsetPage() {
  const { t } = useTranslation()
  const lang = useLang()
  const { data } = useMindset()
  const { data: home } = useHome()
  usePageTitle(t('mindset.title'))

  const hero = data?.blocks.find((b) => b.type === 'HERO')
  const others = data?.blocks.filter((b) => b.type !== 'HERO') ?? []

  return (
    <>
      <section className="mx-auto max-w-screen-2xl px-5 pb-20 pt-36 md:px-10 md:pt-48">
        <p className="label mb-6 text-signal">{hero?.body ?? t('brand.slogan')}</p>
        <SplitText text={t('mindset.title')} className="text-[16vw] leading-[0.9] md:text-[10rem]" trigger="mount" delay={0.1} />
      </section>

      <ParallaxImage src="/brand/lookbook/crew.webp" alt={t('home.panels.hoodies.alt')} wrapperClassName="h-[80dvh] md:h-dvh" className="object-[50%_35%]" strength={12} />

      {home?.philosophy.body && (
        <section className="mx-auto max-w-screen-2xl px-5 py-32 md:px-10 md:py-48">
          <ScrollHighlight key={lang} text={home.philosophy.body} className="max-w-6xl font-display text-4xl uppercase leading-[1.1] md:text-7xl" />
        </section>
      )}

      <div className="border-y border-ink-line py-6 md:py-10">
        <Marquee items={[t('brand.think'), t('brand.wear'), t('brand.join')]} className="font-display text-6xl uppercase leading-none md:text-[9rem]" />
      </div>

      {others.map((b) => (
        <section key={b.id} className="mx-auto max-w-screen-2xl border-b border-ink-line px-5 py-24 md:px-10 md:py-40">
          {b.type === 'QUOTE' ? (
            <Reveal>
              <blockquote className="max-w-5xl">
                <p className="font-display text-4xl uppercase leading-[1.1] md:text-7xl">{b.body}</p>
                {b.attribution && <footer className="label mt-8 text-signal">{b.attribution}</footer>}
              </blockquote>
            </Reveal>
          ) : (
            <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
              {b.title && <h2 className="text-4xl md:text-5xl">{b.title}</h2>}
              {b.body && (
                <ul>
                  {b.body.split('.').map((s) => s.trim()).filter(Boolean).map((sentence, i) => (
                    <li key={sentence}>
                      <Reveal delay={i * 0.06}>
                        <p className="border-t border-ink-line py-5 font-display text-4xl uppercase transition-[padding,color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] hover:pl-6 hover:text-signal md:text-6xl">{sentence}</p>
                      </Reveal>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      ))}

      <section className="px-5 py-28 text-center md:py-40">
        <Link to="/shop" className="btn-signal" data-cursor={t('home.view')}>{t('home.explore')}</Link>
      </section>
    </>
  )
}
