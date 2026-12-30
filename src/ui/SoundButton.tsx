import { useState } from 'preact/hooks'
import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'

export type SoundSetting = { on: boolean; toggle: () => void }

/** iPhones mute web audio in silent mode, and a page can't tell that they do. */
const IPHONE = /iPhone/.test(navigator.userAgent)

/**
 * 008 contracts/ui-screens.md. First in a screen's `main`; the styles put it at the top right.
 * `wide`: a line of its own with its name, in the More section.
 */
export function SoundButton({ language, sound, wide }: { language: StartLanguage; sound: SoundSetting; wide?: boolean }) {
  /** Turned on here, so the hint belongs to this tap and leaves with the screen. */
  const [turnedOn, setTurnedOn] = useState(false)
  const label = t(language, 'sound.label')

  function toggle() {
    setTurnedOn(!sound.on)
    sound.toggle()
  }

  return (
    <>
      <button class={wide ? 'sound-row' : 'sound'} type="button" aria-pressed={sound.on} aria-label={label} title={label} onClick={toggle}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
          <path d={sound.on ? 'M16 9q2.5 3 0 6M18.5 6.5q5 5.5 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'} />
        </svg>
        {wide && label}
      </button>
      {/* Always in the page, so the hint is announced when it fills in. */}
      <p class="sound-hint" role="status" data-testid="sound-hint">
        {IPHONE && turnedOn && t(language, 'sound.silentMode')}
      </p>
    </>
  )
}
