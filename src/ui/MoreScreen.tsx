import { useEffect, useRef } from 'preact/hooks'
import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'
import { Palomitas } from './Palomitas.tsx'
import { RecoveryPanel, type Recovery } from './RecoveryPanel.tsx'
import { ThemePicker } from './ThemePicker.tsx'
import { SoundButton, type SoundSetting } from './SoundButton.tsx'

type Props = {
  language: StartLanguage
  sound: SoundSetting
  recovery: Recovery
  /** null while it loads. */
  hasProgress: boolean | null
}

/** Sound, the look, the recovery code and About. */
export function MoreScreen({ language, sound, recovery, hasProgress }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [])
  return (
    <main class="screen" data-testid="more">
      <h1 class="score" tabIndex={-1} ref={heading}>
        {t(language, 'nav.more')}
      </h1>
      <SoundButton language={language} sound={sound} wide />
      <ThemePicker language={language} />
      {hasProgress === null ? <p>{t(language, 'net.loading')}</p> : <RecoveryPanel language={language} hasProgress={hasProgress} {...recovery} />}
      <section class="board-note" aria-labelledby="about-heading">
        <h2 id="about-heading">{t(language, 'start.about')}</h2>
        <div class="with-palomitas">
          <Palomitas mood="hello" />
          <p>{t(language, 'about.palomitas')}</p>
        </div>
        <p class="about">{t(language, 'about.body')}</p>
      </section>
    </main>
  )
}
