import { useEffect, useId, useRef, useState } from 'preact/hooks'
import type { Replaces } from '../api/types.ts'
import { showCode } from '../game/recovery.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { levelLabel } from './config.ts'

export type Recovery = {
  /** This player's code, or a new one in place of `replace`. Null if it can't be shown. */
  getCode: (replace?: string) => Promise<string | null>
  /** What went wrong, what this device would lose, or null once recovered. */
  enterCode: (code: string, confirm: boolean) => Promise<{ error: MessageKey } | { replaces: Replaces } | null>
}

type Props = Recovery & {
  language: StartLanguage
  /** A round is finished, so there is something to keep. */
  hasProgress: boolean
  /** Open on the form, as the start screen's link does. */
  entering: boolean
}

type Panel = { kind: 'none' } | { kind: 'code'; code: string; asking: boolean } | { kind: 'enter'; replaces: Replaces | null }

/** specs/007-recovery-code/contracts/ui-screens.md "Keep your progress". */
export function RecoveryPanel({ language, hasProgress, entering, getCode, enterCode }: Props) {
  const id = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const input = useRef<HTMLInputElement>(null)
  /** What just opened: the code, or a question. */
  const opened = useRef<HTMLParagraphElement>(null)
  const [panel, setPanel] = useState<Panel>(entering ? { kind: 'enter', replaces: null } : { kind: 'none' })
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<MessageKey | null>(null)
  const [copied, setCopied] = useState<MessageKey | null>(null)
  const [busy, setBusy] = useState(false)

  const replaces = panel.kind === 'enter' ? panel.replaces : null
  const code = panel.kind === 'code' ? panel.code : null
  const asking = panel.kind === 'code' && panel.asking
  useEffect(() => {
    if (panel.kind === 'enter' && !replaces) input.current?.focus()
    else if (panel.kind !== 'none') opened.current?.focus()
  }, [panel.kind, code, asking, replaces])

  function close() {
    setPanel({ kind: 'none' })
    setError(null)
    setCopied(null)
    heading.current?.focus()
  }

  async function show(replace?: string) {
    if (busy) return
    setBusy(true)
    setError(null)
    setCopied(null)
    const got = await getCode(replace)
    setBusy(false)
    if (got) setPanel({ kind: 'code', code: got, asking: false })
    else setError('net.error')
  }

  async function submit(confirm: boolean) {
    if (busy) return
    setBusy(true)
    setError(null)
    const outcome = await enterCode(typed, confirm)
    if (!outcome) return // the screen starts over with the recovered progress
    setBusy(false)
    if ('replaces' in outcome) return setPanel({ kind: 'enter', replaces: outcome.replaces })
    setPanel({ kind: 'enter', replaces: null })
    setError(outcome.error)
    input.current?.focus()
  }

  async function copy(text: string) {
    setCopied(null)
    try {
      await navigator.clipboard.writeText(text)
      setCopied('recovery.copied')
    } catch {
      setCopied('recovery.copyFailed')
    }
  }

  const waiting = busy ? 'true' : 'false'
  const problem = (
    <p id={`${id}-error`} class="form-error" role="alert">
      {error && t(language, error)}
    </p>
  )
  const cancel = (
    <button class="button quiet" type="button" onClick={close}>
      {t(language, 'nickname.cancel')}
    </button>
  )

  return (
    <section class="board-note" aria-labelledby={`${id}-title`} data-testid="recovery">
      <h2 id={`${id}-title`} tabIndex={-1} ref={heading}>
        {t(language, 'recovery.title')}
      </h2>

      {panel.kind === 'none' && (
        <>
          <p>{t(language, hasProgress ? 'recovery.intro' : 'recovery.notYet')}</p>
          {problem}
          {hasProgress && (
            <button class="button quiet" type="button" onClick={() => void show()} aria-disabled={waiting}>
              {t(language, busy ? 'net.loading' : 'recovery.show')}
            </button>
          )}
          <button class="text-button" type="button" onClick={() => setPanel({ kind: 'enter', replaces: null })}>
            {t(language, 'recovery.enter')}
          </button>
        </>
      )}

      {panel.kind === 'code' && !panel.asking && (
        <>
          <p tabIndex={-1} ref={opened}>
            {t(language, 'recovery.code')} <strong class="recovery-code" data-testid="recovery-code">{showCode(panel.code)}</strong>
          </p>
          <p>{t(language, 'recovery.warning')}</p>
          <button class="button" type="button" onClick={() => void copy(showCode(panel.code))}>
            {t(language, 'recovery.copy')}
          </button>
          <p role="status">{copied && t(language, copied)}</p>
          <button class="text-button" type="button" onClick={() => setPanel({ ...panel, asking: true })}>
            {t(language, 'recovery.replace')}
          </button>
          <button class="text-button" type="button" onClick={close}>
            {t(language, 'progress.dismiss')}
          </button>
        </>
      )}

      {panel.kind === 'code' && panel.asking && (
        <>
          <p tabIndex={-1} ref={opened}>
            {t(language, 'recovery.replaceNote')}
          </p>
          {problem}
          <div class="form-actions">
            <button class="button" type="button" onClick={() => void show(panel.code)} aria-disabled={waiting}>
              {t(language, busy ? 'net.loading' : 'recovery.replaceYes')}
            </button>
            {cancel}
          </div>
        </>
      )}

      {panel.kind === 'enter' && !replaces && (
        <form
          class="nickname-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void submit(false)
          }}
        >
          <label for={`${id}-code`}>{t(language, 'recovery.label')}</label>
          <input
            id={`${id}-code`}
            ref={input}
            type="text"
            value={typed}
            onInput={(e) => setTyped(e.currentTarget.value)}
            placeholder="XXXX-XXXX-XXXX"
            maxLength={30}
            autoComplete="off"
            autoCapitalize="characters"
            spellcheck={false}
            enterkeyhint="done"
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={`${id}-error`}
          />
          {problem}
          <div class="form-actions">
            <button class="button" type="submit" aria-disabled={waiting}>
              {t(language, busy ? 'net.loading' : 'recovery.submit')}
            </button>
            {cancel}
          </div>
        </form>
      )}

      {replaces && (
        <>
          <p tabIndex={-1} ref={opened} data-testid="recovery-loses">
            {format(language, 'recovery.loses', { level: levelLabel(replaces.level, language), n: replaces.badges })}
            {replaces.nickname && ` ${format(language, 'recovery.losesNickname', { name: replaces.nickname })}`}
            {replaces.groups > 0 && ` ${t(language, 'recovery.losesGroups')}`}{' '}
            {t(language, replaces.hasCode ? 'recovery.losesHasCode' : 'recovery.losesForGood')}
          </p>
          <div class="form-actions">
            <button class="button" type="button" onClick={() => void submit(true)} aria-disabled={waiting}>
              {t(language, busy ? 'net.loading' : 'recovery.losesYes')}
            </button>
            {cancel}
          </div>
        </>
      )}
    </section>
  )
}
