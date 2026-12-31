import { useEffect, useId, useRef, useState } from 'preact/hooks'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { config } from './config.ts'

type Props = {
  language: StartLanguage
  /** The name to change, or null to join. */
  current: string | null
  /** Save the name; resolves to what went wrong, or null. */
  onSave: (name: string) => Promise<MessageKey | null>
  onCancel?: () => void
  /** The words on the button that cancels. */
  cancel?: MessageKey
  /** Set when the player asked for the form, so typing can start at once. */
  autoFocus?: boolean
}

/** specs/004-leaderboards/contracts/ui-screens.md "Nickname form". */
export function NicknameForm({ language, current, onSave, onCancel, cancel = current === null ? 'nickname.skip' : 'nickname.cancel', autoFocus }: Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(current ?? '')
  const [error, setError] = useState<MessageKey | null>(null)
  const [busy, setBusy] = useState(false)
  const limits = { min: config.nickname.minLength, max: config.nickname.maxLength }

  useEffect(() => {
    if (autoFocus) input.current?.focus()
  }, [])

  async function submit(e: Event) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const problem = await onSave(name)
    setBusy(false)
    setError(problem)
    if (problem) input.current?.focus()
  }

  return (
    <form class="nickname-form" onSubmit={submit} noValidate data-testid="nickname-form">
      <label for={`${id}-name`}>{t(language, 'nickname.label')}</label>
      <input
        id={`${id}-name`}
        ref={input}
        type="text"
        value={name}
        onInput={(e) => setName(e.currentTarget.value)}
        maxLength={limits.max}
        autoComplete="off"
        autoCapitalize="words"
        spellcheck={false}
        enterkeyhint="done"
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={`${id}-error ${id}-hint`}
      />
      <p id={`${id}-error`} class="form-error" role="alert">
        {error && format(language, error, limits)}
      </p>
      <p id={`${id}-hint`} class="muted">
        {format(language, 'nickname.hint', limits)}
      </p>
      <div class="form-actions">
        <button class="button" type="submit" aria-disabled={busy ? 'true' : 'false'}>
          {t(language, busy ? 'net.loading' : current === null ? 'nickname.submit' : 'nickname.save')}
        </button>
        {onCancel && (
          <button class="button quiet" type="button" onClick={onCancel}>
            {t(language, cancel)}
          </button>
        )}
      </div>
    </form>
  )
}
