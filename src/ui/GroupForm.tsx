import { useEffect, useId, useRef, useState } from 'preact/hooks'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { config } from './config.ts'

export type GroupFields = { name: string; nickname: string; public: boolean }

type Props = {
  language: StartLanguage
  /** The group's name to start from; undefined leaves the field out. */
  name?: string
  /** Also ask for a first nickname, and whether to be on the public board. */
  nickname: boolean
  submit: MessageKey
  cancel: MessageKey
  autoFocus?: boolean
  /** Say that the group will see this player's progress. The caller then sends `told`. */
  sharing?: boolean
  /** Resolves to what went wrong, or null. */
  onSubmit: (fields: GroupFields) => Promise<MessageKey | null>
  onCancel: () => void
}

/** Create, rename or join a group (specs/010-family-groups/contracts/ui-screens.md). */
export function GroupForm({ language, name, nickname, submit, cancel, autoFocus, sharing, onSubmit, onCancel }: Props) {
  const id = useId()
  const nameInput = useRef<HTMLInputElement>(null)
  const nicknameInput = useRef<HTMLInputElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [fields, setFields] = useState<GroupFields>({ name: name ?? '', nickname: '', public: false })
  const [error, setError] = useState<MessageKey | null>(null)
  const [busy, setBusy] = useState(false)
  const nicknameLimits = { min: config.nickname.minLength, max: config.nickname.maxLength }
  const nameLimits = { min: config.groups.minLength, max: config.groups.maxLength }
  /** Which field the message is about; null shows it above the buttons. */
  const at = error?.startsWith('nickname.') && nickname ? 'nickname' : error?.startsWith('group.name') ? 'name' : null

  useEffect(() => {
    if (autoFocus) nameInput.current?.focus()
  }, [])

  async function send(e: Event) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const problem = await onSubmit(fields)
    if (!problem) return // the screen has moved on
    setBusy(false)
    setError(problem)
    const field = problem.startsWith('nickname.') ? nicknameInput : problem.startsWith('group.name') ? nameInput : button
    field.current?.focus()
  }

  const field = (key: 'name' | 'nickname', label: MessageKey, hint: MessageKey, limits: { min: number; max: number }) => (
    <>
      <label for={`${id}-${key}`}>{t(language, label)}</label>
      <input
        id={`${id}-${key}`}
        ref={key === 'name' ? nameInput : nicknameInput}
        type="text"
        value={fields[key]}
        onInput={(e) => setFields({ ...fields, [key]: e.currentTarget.value })}
        maxLength={limits.max}
        autoComplete="off"
        autoCapitalize="words"
        spellcheck={false}
        enterkeyhint="done"
        aria-invalid={at === key ? 'true' : 'false'}
        aria-describedby={`${id}-${key}-error ${id}-${key}-hint`}
      />
      <p id={`${id}-${key}-error`} class="form-error" role="alert">
        {at === key && format(language, error!, limits)}
      </p>
      <p id={`${id}-${key}-hint`} class="muted">
        {format(language, hint, limits)}
      </p>
    </>
  )

  return (
    <form class="nickname-form" onSubmit={send} noValidate data-testid="group-form">
      {name !== undefined && field('name', 'group.name', 'group.nameHint', nameLimits)}
      {nickname && field('nickname', 'nickname.label', 'group.nicknameHint', nicknameLimits)}
      {nickname && (
        <label class="check">
          <input type="checkbox" checked={fields.public} onChange={(e) => setFields({ ...fields, public: e.currentTarget.checked })} />
          <span>{t(language, 'group.public')}</span>
        </label>
      )}
      {sharing && <p class="muted">{t(language, 'sharing.note')}</p>}
      <p class="form-error" role="alert">
        {error && at === null && format(language, error, { n: config.groups.perPlayer })}
      </p>
      <div class="form-actions">
        <button class="button" type="submit" ref={button} aria-disabled={busy ? 'true' : 'false'}>
          {t(language, busy ? 'net.loading' : submit)}
        </button>
        <button class="button quiet" type="button" onClick={onCancel}>
          {t(language, cancel)}
        </button>
      </div>
    </form>
  )
}
