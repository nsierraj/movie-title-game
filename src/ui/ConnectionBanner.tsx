import type { StartLanguage } from '../game/types.ts'
import { t, type MessageKey } from '../i18n/index.ts'

type Props = { language: StartLanguage; message: MessageKey | null }

/** contracts/ui-screens.md "Connection banner": one role="status" region on every screen. */
export function ConnectionBanner({ language, message }: Props) {
  return (
    <p class={`net-banner${message ? ' is-shown' : ''}`} role="status" data-testid="net-banner">
      {message ? t(language, message) : ''}
    </p>
  )
}
