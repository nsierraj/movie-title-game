import { useEffect, useRef } from 'preact/hooks'
import type { StartLanguage } from '../game/types.ts'
import { t, type MessageKey } from '../i18n/index.ts'
import { LanguageSwitch } from './LanguageSwitch.tsx'
import { NicknameForm } from './NicknameForm.tsx'
import { Palomitas } from './Palomitas.tsx'

type Props = {
  language: StartLanguage
  onLanguageChange: (lang: StartLanguage) => void
  /** Save the name and go on; resolves to what went wrong, or null. */
  onJoin: (name: string) => Promise<MessageKey | null>
  onSkip: () => void
  /** The player has a recovery code from another device. */
  onCode: () => void
}

/** A new player's first screen: a nickname for the leaderboard, or straight to the game (specs/015-welcome). */
export function WelcomeScreen({ language, onLanguageChange, onJoin, onSkip, onCode }: Props) {
  const chosen = useRef<HTMLInputElement>(null)
  // As on the start screen. The nickname doesn't take the focus: that would open the phone's keyboard over the greeting.
  useEffect(() => {
    chosen.current?.focus()
  }, [])
  return (
    <main class="screen" data-testid="welcome">
      <header class="masthead">
        <h1 class="wordmark">
          {t(language, 'app.title')}
          <span class="tagline">{t(language, 'start.tagline')}</span>
        </h1>
        <LanguageSwitch language={language} onChange={onLanguageChange} chosen={chosen} />
      </header>
      <section class="board-note" aria-labelledby="welcome-heading">
        <div class="with-palomitas">
          <Palomitas mood="hello" />
          <div>
            <h2 id="welcome-heading">{t(language, 'welcome.title')}</h2>
            <p>{t(language, 'welcome.ask')}</p>
          </div>
        </div>
        <NicknameForm language={language} current={null} onSave={onJoin} onCancel={onSkip} cancel="welcome.skip" />
      </section>
      <button class="text-button" type="button" onClick={onCode}>
        {t(language, 'recovery.enter')}
      </button>
    </main>
  )
}
