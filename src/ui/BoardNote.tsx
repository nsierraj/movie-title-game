import { useEffect, useRef, useState } from 'preact/hooks'
import type { Player, Results } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { loadBoardDeclined, saveBoardDeclined } from '../storage/device.ts'
import { NicknameForm } from './NicknameForm.tsx'

type Props = {
  language: StartLanguage
  board: Results['board']
  player: Player | null
  onJoin: (name: string) => Promise<MessageKey | null>
  onOpen: () => void
}

/** The leaderboard's part of the results of a daily or Survival run (contracts/ui-screens.md "Results"). */
export function BoardNote({ language, board, player, onJoin, onOpen }: Props) {
  /** `asked`: the player opened the form from the small link. */
  const [form, setForm] = useState<'offered' | 'asked' | 'closed'>(() => (loadBoardDeclined() ? 'closed' : 'offered'))
  const link = useRef<HTMLButtonElement>(null)
  const place = useRef<HTMLParagraphElement>(null)
  /** True while the form is saving: focus moves to the place in the same step that removes the form. */
  const joining = useRef(false)
  const declined = useRef(false)
  const canOffer = player !== null && player.canJoin && player.nickname === null
  const rank = player?.nickname ? board?.rank : null
  const groups = board?.groups ?? []

  useEffect(() => {
    if (joining.current && player?.nickname) place.current?.focus()
    joining.current = false
  }, [player?.nickname])

  useEffect(() => {
    if (declined.current) link.current?.focus()
    declined.current = false
  }, [form])

  return (
    <section class="board-note" aria-label={t(language, 'board.title')} data-testid="board-note">
      {board?.counts === false && <p data-testid="board-late">{t(language, 'board.late')}</p>}
      {player?.nickname && (rank || groups.length === 0) && (
        <p class="highlight" tabIndex={-1} ref={place} data-testid="board-place">
          {rank
            ? format(language, board?.kind === 'survival' ? 'board.placeWeek' : 'board.placeToday', { rank })
            : format(language, 'nickname.current', { name: player.nickname })}
        </p>
      )}
      {groups.map((g) => (
        <p class="highlight" key={g.id} data-testid="group-place">
          {format(language, board?.kind === 'survival' ? 'group.placeWeek' : 'group.placeToday', { name: g.name, rank: g.rank })}
        </p>
      ))}
      {canOffer && form !== 'closed' && (
        <>
          <h2>{t(language, 'nickname.join')}</h2>
          <NicknameForm
            language={language}
            current={null}
            autoFocus={form === 'asked'}
            onSave={async (name) => {
              joining.current = true
              const problem = await onJoin(name)
              if (problem) joining.current = false
              return problem
            }}
            onCancel={() => {
              saveBoardDeclined()
              declined.current = true
              setForm('closed')
            }}
          />
        </>
      )}
      {canOffer && form === 'closed' && (
        <button class="text-button" type="button" ref={link} onClick={() => setForm('asked')}>
          {t(language, 'nickname.join')}
        </button>
      )}
      <button class="text-button" type="button" onClick={onOpen}>
        {t(language, 'board.see')}
      </button>
    </section>
  )
}
