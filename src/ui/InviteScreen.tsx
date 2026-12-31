import { useEffect, useId, useRef, useState } from 'preact/hooks'
import type { GroupView, InviteView, Player } from '../api/types.ts'
import { cleanCode, INVITE_LENGTH, showCode } from '../game/recovery.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { config } from './config.ts'
import { GroupForm } from './GroupForm.tsx'
import { needsNickname, type GroupCall } from './groups.ts'

type Props = {
  language: StartLanguage
  onLanguageChange: (lang: StartLanguage) => void
  /** From a link; null asks for one. */
  code: string | null
  player: Player | null
  call: GroupCall
  onJoined: (group: Pick<GroupView, 'id'>) => void
  onClose: () => void
}

/** specs/010-family-groups/contracts/ui-screens.md "Invite". */
export function InviteScreen({ language, onLanguageChange, code: linked, player, call, onJoined, onClose }: Props) {
  const id = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [typed, setTyped] = useState(linked ? showCode(linked) : '')
  const [found, setFound] = useState<{ code: string; invite: InviteView } | null>(null)
  const [error, setError] = useState<MessageKey | null>(null)
  const [busy, setBusy] = useState(linked !== null)

  async function look(raw: string) {
    setBusy(true)
    setError(null)
    const code = cleanCode(raw, INVITE_LENGTH)
    const invite = code ? await call('invite', { code }) : 'group.wrong'
    setBusy(false)
    if (typeof invite === 'string') return setError(invite)
    if (invite.joined) return onJoined({ id: invite.joined })
    setFound({ code: code!, invite })
  }

  useEffect(() => {
    if (linked) void look(linked)
    else input.current?.focus()
  }, [])
  useEffect(() => {
    if (found) heading.current?.focus()
  }, [found])
  useEffect(() => {
    if (error) input.current?.focus()
  }, [error])

  const other = language === 'es' ? 'en' : 'es'
  return (
    <main class="screen" data-testid="invite">
      <button class="text-button" type="button" lang={other === 'es' ? 'es-MX' : 'en-US'} onClick={() => onLanguageChange(other)}>
        {t(language, other === 'es' ? 'start.spanish' : 'start.english')}
      </button>
      <h1 class="score" tabIndex={-1} ref={heading}>
        {found ? format(language, 'group.invited', { name: found.invite.name }) : t(language, 'groups.haveCode')}
      </h1>

      {found && (
        <>
          <p>{format(language, 'group.size', { n: found.invite.members })}</p>
          <p>{t(language, 'group.about')}</p>
          <GroupForm
            language={language}
            nickname={needsNickname(player)}
            submit="group.join"
            cancel="group.notNow"
            sharing={player?.progress !== false}
            onSubmit={async ({ nickname, public: isPublic }) => {
              const res = await call('join', { code: found.code, nickname, public: isPublic, told: true })
              if (typeof res === 'string') return res
              onJoined(res.group!)
              return null
            }}
            onCancel={onClose}
          />
          {needsNickname(player) && <p class="muted">{format(language, 'group.otherBrowser', { code: showCode(found.code) })}</p>}
        </>
      )}

      {!found && busy && linked && <p role="status">{t(language, 'net.loading')}</p>}
      {!found && !(busy && linked) && (
        <form
          class="nickname-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy) void look(typed)
          }}
        >
          <label for={`${id}-code`}>{t(language, 'group.code')}</label>
          <input
            id={`${id}-code`}
            ref={input}
            type="text"
            value={typed}
            onInput={(e) => setTyped(e.currentTarget.value)}
            placeholder="XXXX-XXXX"
            maxLength={20}
            autoComplete="off"
            autoCapitalize="characters"
            spellcheck={false}
            enterkeyhint="done"
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={`${id}-error`}
          />
          <p id={`${id}-error`} class="form-error" role="alert">
            {error && format(language, error, { n: config.groups.perPlayer })}
          </p>
          <div class="form-actions">
            <button class="button" type="submit" aria-disabled={busy ? 'true' : 'false'}>
              {t(language, busy ? 'net.loading' : 'group.find')}
            </button>
            <button class="button quiet" type="button" onClick={onClose}>
              {t(language, 'group.notNow')}
            </button>
          </div>
        </form>
      )}
    </main>
  )
}
