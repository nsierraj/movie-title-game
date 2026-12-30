import { useEffect, useRef } from 'preact/hooks'
import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'

type Props = { language: StartLanguage; note: string; yes: string; busy?: boolean; onConfirm: () => void; onCancel: () => void }

/** Asks before something that can't be undone. Takes focus when it opens; the opener takes it back. */
export function Question({ language, note, yes, busy, onConfirm, onCancel }: Props) {
  const text = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    text.current?.focus()
  }, [])
  return (
    <>
      <p tabIndex={-1} ref={text} data-testid="question-note">
        {note}
      </p>
      <div class="form-actions">
        <button class="button" type="button" onClick={onConfirm} aria-disabled={busy ? 'true' : 'false'}>
          {busy ? t(language, 'net.loading') : yes}
        </button>
        <button class="button quiet" type="button" onClick={onCancel}>
          {t(language, 'nickname.cancel')}
        </button>
      </div>
    </>
  )
}
