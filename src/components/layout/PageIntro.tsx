import type { ReactNode } from 'react'
import { Reveal } from '@/components/motion/Reveal'
import { SplitText } from '@/components/motion/SplitText'

interface PageIntroProps {
  eyebrow?: string
  title: string
  intro?: string
  children?: ReactNode
}

/** En-tête éditorial commun : beaucoup de vide, titre massif, texte court. */
export function PageIntro({ eyebrow, title, intro, children }: PageIntroProps) {
  return (
    <section className="mx-auto max-w-screen-2xl px-5 pb-24 pt-36 md:px-10 md:pt-48">
      <Reveal>
        {eyebrow && <p className="label mb-6 text-signal">{eyebrow}</p>}
        <SplitText text={title} className="text-6xl md:text-8xl xl:text-9xl" trigger="mount" delay={0.1} />
      </Reveal>
      {intro && (
        <Reveal delay={0.15}>
          <p className="mt-10 max-w-xl text-lg text-mute md:text-xl">{intro}</p>
        </Reveal>
      )}
      {children}
    </section>
  )
}
