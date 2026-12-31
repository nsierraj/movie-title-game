import { useEffect, useRef } from 'preact/hooks'
import type { Player } from '../api/types.ts'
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
  /** The player asked to type a recovery code. */
  entering: boolean
  /** null while it loads. */
  hasProgress: boolean | null
  player: Player | null
  /** Resolves to false if it didn't work. */
  onSharing: (show: boolean) => Promise<boolean>
}

/** Sound, the look, what groups see, the recovery code and About. */
export function MoreScreen({ language, sound, recovery, entering, hasProgress, player, onSharing }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!entering) heading.current?.focus()
  }, [])
  return (
    <main class="screen" data-testid="more">
      <h1 class="score" tabIndex={-1} ref={heading}>
        {t(language, 'nav.more')}
      </h1>
      <SoundButton language={language} sound={sound} wide />
      <ThemePicker language={language} />
      {player && player.groups.length > 0 && (
        <section class="board-note" aria-labelledby="sharing-heading">
          <h2 id="sharing-heading">{t(language, 'groups.title')}</h2>
          <label class="check">
            <input
              type="checkbox"
              checked={player.progress === true}
              aria-describedby="sharing-what"
              onChange={async (e) => {
                const box = e.currentTarget
                if (!(await onSharing(box.checked))) box.checked = !box.checked
              }}
            />
            <span>{t(language, 'sharing.label')}</span>
          </label>
          <p id="sharing-what" class="muted">
            {t(language, 'sharing.what')}
          </p>
        </section>
      )}
      {hasProgress === null ? <p>{t(language, 'net.loading')}</p> : <RecoveryPanel language={language} hasProgress={hasProgress} entering={entering} {...recovery} />}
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
