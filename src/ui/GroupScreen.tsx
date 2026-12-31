import { useEffect, useRef, useState } from 'preact/hooks'
import type { GroupReply, GroupView, Player } from '../api/types.ts'
import { showCode } from '../game/recovery.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { config } from './config.ts'
import { GroupForm } from './GroupForm.tsx'
import { inviteLink, needsNickname, type GroupCall } from './groups.ts'
import { Question } from './Question.tsx'
import { ShareText } from './ShareButton.tsx'

type NewProps = { language: StartLanguage; player: Player | null; call: GroupCall; onCreated: (group: GroupView) => void; onClose: () => void }

/** specs/010-family-groups/contracts/ui-screens.md "New group". */
export function NewGroupScreen({ language, player, call, onCreated, onClose }: NewProps) {
  /** Picked once, so sending again can't make a second group. */
  const [id] = useState(() => crypto.randomUUID())
  return (
    <main class="screen" data-testid="new-group">
      <h1 class="score">{t(language, 'groups.create')}</h1>
      <p>{t(language, 'groups.intro')}</p>
      <GroupForm
        language={language}
        name=""
        nickname={needsNickname(player)}
        submit="group.createSubmit"
        cancel="nickname.cancel"
        autoFocus
        sharing={player?.progress !== false}
        onSubmit={async (fields) => {
          const res = await call('create', { id, ...fields, told: true })
          if (typeof res === 'string') return res
          onCreated(res.group!)
          return null
        }}
        onCancel={onClose}
      />
    </main>
  )
}

type Props = {
  language: StartLanguage
  id: string
  /** Just made, so it needn't load. */
  initial?: GroupView
  call: GroupCall
  onMember: (ref: number) => void
  onBack: () => void
}

type Panel = { kind: 'none' | 'rename' | 'replace' | 'leave' | 'delete' } | { kind: 'remove'; ref: number; name: string }

/** specs/010-family-groups/contracts/ui-screens.md "Group". */
export function GroupScreen({ language, id, initial, call, onMember, onBack }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [group, setGroup] = useState<GroupView | null>(initial ?? null)
  const [panel, setPanel] = useState<Panel>({ kind: 'none' })
  const [error, setError] = useState<MessageKey | null>(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    setError(null)
    const res = await call('view', { id })
    if (typeof res === 'string') setError(res)
    else setGroup(res.group)
  }

  useEffect(() => {
    if (!initial) void load()
  }, [])
  // Once there is a name to read.
  const loaded = group !== null
  useEffect(() => {
    if (loaded) heading.current?.focus()
  }, [loaded])

  function close() {
    setPanel({ kind: 'none' })
    heading.current?.focus()
  }

  /** Resolves to what went wrong, or null. */
  async function act(action: 'delete' | 'leave' | 'remove' | 'rename' | 'replace', body: Record<string, unknown> = {}): Promise<MessageKey | null> {
    setBusy(true)
    setError(null)
    const res: GroupReply | MessageKey = await call(action, { id, ...body })
    setBusy(false)
    if (typeof res === 'string') return res
    if (!res.group) onBack()
    else {
      setGroup(res.group)
      close()
    }
    return null
  }

  async function confirm(...args: Parameters<typeof act>) {
    if (busy) return
    const problem = await act(...args)
    if (!problem) return
    setError(problem)
    close()
  }

  const back = (
    <button class="button quiet" type="button" onClick={onBack}>
      {t(language, 'progress.back')}
    </button>
  )
  const problem = (
    <p class="form-error" role="alert">
      {error && format(language, error, { n: config.groups.perPlayer })}
    </p>
  )
  if (!group) {
    return (
      <main class="screen" data-testid="group">
        <p role="status">{!error && t(language, 'net.loading')}</p>
        {problem}
        {back}
      </main>
    )
  }

  const link = (label: MessageKey, next: Panel) => (
    <button class="text-button" type="button" onClick={() => setPanel(next)}>
      {t(language, label)}
    </button>
  )
  const ask = (note: MessageKey, yes: MessageKey, onConfirm: () => void, params: Record<string, string> = {}) => (
    <Question language={language} note={format(language, note, params)} yes={t(language, yes)} busy={busy} onConfirm={onConfirm} onCancel={close} />
  )

  return (
    <main class="screen" data-testid="group">
      <h1 class="score" tabIndex={-1} ref={heading}>
        {group.name}
      </h1>
      {problem}

      <section class="board-note" aria-labelledby="group-invite">
        <h2 id="group-invite">{t(language, 'group.invite')}</h2>
        {panel.kind === 'replace' ? (
          ask('group.replaceNote', 'group.replaceYes', () => void confirm('replace', { code: group.code }))
        ) : (
          <>
            <p>{t(language, 'group.inviteNote')}</p>
            <ShareText
              key={group.code}
              language={language}
              label="group.share"
              text={`${format(language, 'group.shareText', { name: group.name, app: t(language, 'app.title') })}\n${inviteLink(group.code)}`}
            />
            <p>
              {t(language, 'group.code')}: <strong class="recovery-code" data-testid="group-code">{showCode(group.code)}</strong>
            </p>
            {group.manager && link('group.replace', { kind: 'replace' })}
          </>
        )}
      </section>

      <section class="board-note" aria-labelledby="group-members">
        <h2 id="group-members">{t(language, 'group.members')}</h2>
        {panel.kind === 'remove' ? (
          ask('group.removeNote', 'group.removeYes', () => void confirm('remove', { ref: panel.ref }), { name: panel.name })
        ) : (
          <ul class="member-list">
            {group.members.map((m) => {
              const name = m.name ?? t(language, 'group.noNickname')
              return (
                <li key={m.ref}>
                  <span>
                    {m.you ? (
                      format(language, 'board.you', { name })
                    ) : (
                      <button class="text-button" type="button" aria-label={format(language, 'member.see', { name })} onClick={() => onMember(m.ref)}>
                        {name}
                      </button>
                    )}
                    {m.manager && <span class="muted"> · {t(language, 'group.manages')}</span>}
                  </span>
                  {group.manager && !m.you && (
                    <button class="text-button" type="button" aria-label={format(language, 'group.removeWho', { name })} onClick={() => setPanel({ kind: 'remove', ref: m.ref, name })}>
                      {t(language, 'group.remove')}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section class="board-note" aria-label={group.name}>
        {panel.kind === 'rename' && (
          <GroupForm
            language={language}
            name={group.name}
            nickname={false}
            submit="nickname.save"
            cancel="nickname.cancel"
            autoFocus
            onSubmit={({ name }) => act('rename', { name })}
            onCancel={close}
          />
        )}
        {panel.kind === 'leave' && ask(group.manager && group.members.length > 1 ? 'group.leaveNoteManager' : 'group.leaveNote', 'nickname.leaveYes', () => void confirm('leave'))}
        {panel.kind === 'delete' && ask('group.deleteNote', 'group.deleteYes', () => void confirm('delete'))}
        {panel.kind !== 'rename' && panel.kind !== 'leave' && panel.kind !== 'delete' && (
          <>
            {group.manager && link('group.rename', { kind: 'rename' })}
            {link('group.leave', { kind: 'leave' })}
            {group.manager && link('group.delete', { kind: 'delete' })}
          </>
        )}
      </section>
      {back}
    </main>
  )
}
