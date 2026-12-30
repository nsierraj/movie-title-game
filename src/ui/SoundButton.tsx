import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'

export type SoundSetting = { on: boolean; toggle: () => void }

/** 008 contracts/ui-screens.md. First in a screen's `main`; the styles put it at the top right. */
export function SoundButton({ language, sound }: { language: StartLanguage; sound: SoundSetting }) {
  const label = t(language, 'sound.label')
  return (
    <button class="sound" type="button" aria-pressed={sound.on} aria-label={label} title={label} onClick={sound.toggle}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
        <path d={sound.on ? 'M16 9q2.5 3 0 6M18.5 6.5q5 5.5 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'} />
      </svg>
    </button>
  )
}
