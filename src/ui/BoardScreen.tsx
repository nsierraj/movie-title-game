import { useEffect, useId, useRef, useState } from 'preact/hooks'
import type { BoardView, Player } from '../api/types.ts'
import type { BoardKind } from '../game/board.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { loadBoardGroup, saveBoardGroup } from '../storage/device.ts'
import { clockTime, closingTime } from './board.ts'
import { NicknameForm } from './NicknameForm.tsx'
import { Question } from './Question.tsx'
import { Palomitas } from './Palomitas.tsx'

type Props = {
  language: StartLanguage
  /** The board to open with. */
  initial: BoardKind
  player: Player | null
  /** One part of a board, or null if it can't be shown. */
  load: (kind: BoardKind, from: number, group: string | null) => Promise<BoardView | null>
  onSave: (name: string) => Promise<MessageKey | null>
  /** Resolves to false if it didn't work. */
  onLeave: () => Promise<boolean>
  /** Go on the public boards. */
  onPublic: () => Promise<boolean>
  onGroup: (id: string) => void
  /** A name on a group's board. */
  onMember: (group: string, ref: number, kind: BoardKind) => void
  onNewGroup: () => void
  onCode: () => void
}

/** specs/004-leaderboards/contracts/ui-screens.md "Leaderboard". */
export function BoardScreen({ language, initial, player, load, onSave, onLeave, onPublic, onGroup, onMember, onNewGroup, onCode }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const manage = useRef<HTMLHeadingElement>(null)
  const scopeId = useId()
  const [kind, setKind] = useState(initial)
  const [chosen, setChosen] = useState(loadBoardGroup)
  /** The group on show, or null for everyone. One the player is no longer in falls back to that. */
  const group = player?.groups.find((g) => g.id === chosen) ?? null
  const groupId = group?.id ?? null
  const [view, setView] = useState<BoardView | null>(null)
  const [failed, setFailed] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [panel, setPanel] = useState<'none' | 'change' | 'leave'>('none')
  /** The latest request. An answer to an older one is dropped. */
  const request = useRef(0)

  useEffect(() => {
    heading.current?.focus()
  }, [])

  async function refresh(which: BoardKind) {
    const mine = ++request.current
    setFailed(false)
    const loaded = await load(which, 0, groupId)
    if (mine !== request.current) return
    setView(loaded)
    setFailed(loaded === null)
  }

  // A new name, or none, changes the rows.
  useEffect(() => {
    void refresh(kind)
  }, [kind, groupId, player?.nickname, player?.public])

  function choose(next: BoardKind) {
    if (next === kind) return
    setView(null)
    setKind(next)
  }

  function chooseGroup(id: string | null) {
    saveBoardGroup(id)
    setView(null)
    setChosen(id)
  }

  async function more() {
    if (!view || loadingMore) return
    const mine = request.current
    setLoadingMore(true)
    const part = await load(kind, view.rows.length, groupId)
    setLoadingMore(false)
    if (part && mine === request.current) setView({ ...part, rows: [...view.rows, ...part.rows] })
  }

  /** Close the form or question that had focus. */
  function closePanel() {
    setPanel('none')
    manage.current?.focus()
  }

  /** Plays under a nickname, but not in public. */
  const hidden = player !== null && player.nickname !== null && !player.public

  const tab = (value: BoardKind) => (
    <button class="board-tab" type="button" aria-pressed={kind === value ? 'true' : 'false'} onClick={() => choose(value)}>
      {t(language, value === 'daily' ? 'board.daily' : 'board.survival')}
    </button>
  )

  return (
    <main class="screen" data-testid="board-screen">
      <h1 class="score" tabIndex={-1} ref={heading}>
        {t(language, 'board.title')}
      </h1>
      {player && player.groups.length > 0 && (
        <div class="board-scope">
          <label for={scopeId}>{t(language, 'board.scope')}</label>
          <select id={scopeId} value={groupId ?? ''} onChange={(e) => chooseGroup(e.currentTarget.value || null)}>
            <option value="">{t(language, 'board.everyone')}</option>
            {player.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div class="board-tabs">
        {tab('daily')}
        {tab('survival')}
      </div>

      <div class="board-status" role="status" data-testid="board-status">
        {failed && <p>{t(language, 'board.failed')}</p>}
        {!view && !failed && <p>{t(language, 'net.loading')}</p>}
        {view?.you && (
          <p class="highlight" data-testid="board-your-place">
            {format(language, 'board.yourPlace', { rank: view.you.rank })}
          </p>
        )}
        {view && !view.you && view.rows.length > 0 && (group || !hidden) && <p>{t(language, 'board.notOnIt')}</p>}
        {view && view.rows.length === 0 && (
          <div class="with-palomitas">
            <Palomitas mood="sleep" />
            <p data-testid="board-empty">{t(language, kind === 'daily' ? 'board.emptyDaily' : 'board.emptySurvival')}</p>
          </div>
        )}
        {view && view.best !== null && <p data-testid="board-best">{format(language, 'results.best', { n: view.best })}</p>}
      </div>
      {failed && (
        <button class="button quiet" type="button" onClick={() => void refresh(kind)}>
          {t(language, 'board.retry')}
        </button>
      )}

      {view && (
        <section class={view.rows.length > 0 ? 'board card' : 'board'} aria-label={t(language, kind === 'daily' ? 'board.daily' : 'board.survival')}>
          <p class="muted" data-testid="board-closes">
            {format(language, 'board.closes', { time: closingTime(language, view.closesAt) })}
          </p>
          {view.previous && (
            <p data-testid="board-previous">
              {format(language, kind === 'daily' ? 'board.previousDaily' : 'board.previousSurvival', {
                names: view.previous.names.join(', '),
                n: view.previous.score,
              })}
            </p>
          )}
          {view.rows.length > 0 && (
            <>
              <table class="board-table">
                <thead>
                  <tr>
                    <th scope="col">{t(language, 'board.rank')}</th>
                    <th scope="col">{t(language, 'board.name')}</th>
                    <th scope="col">{t(language, 'board.points')}</th>
                    <th scope="col">{t(language, 'board.time')}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map((r) => (
                    <tr key={r.name} class={r.you ? 'is-you' : undefined}>
                      <td>{r.rank}</td>
                      <th scope="row">
                        {r.you ? (
                          format(language, 'board.you', { name: r.name })
                        ) : group && r.ref !== undefined ? (
                          <button class="text-button" type="button" aria-label={format(language, 'member.see', { name: r.name })} onClick={() => onMember(group.id, r.ref!, kind)}>
                            {r.name}
                          </button>
                        ) : (
                          r.name
                        )}
                      </th>
                      <td>{r.score}</td>
                      <td>{clockTime(r.ms)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {view.more && (
                <button class="button quiet" type="button" onClick={more} aria-disabled={loadingMore ? 'true' : 'false'}>
                  {t(language, loadingMore ? 'net.loading' : 'board.more')}
                </button>
              )}
              <p class="muted">{t(language, 'board.tie')}</p>
            </>
          )}
        </section>
      )}

      {group && (
        <button class="button" type="button" onClick={() => onGroup(group.id)}>
          {t(language, 'groups.open')}
        </button>
      )}

      {player && (player.canJoin || player.nickname) && (
        <section class="board-note" aria-labelledby="nickname-heading">
          <h2 id="nickname-heading" tabIndex={-1} ref={manage} data-testid="nickname-heading">
            {player.nickname ? format(language, 'nickname.current', { name: player.nickname }) : t(language, 'nickname.join')}
          </h2>
          {hidden && <p data-testid="board-hidden">{t(language, 'public.off')}</p>}
          {(!player.nickname || panel === 'change') && (
            <NicknameForm
              key={player.nickname ?? ''}
              language={language}
              current={player.nickname}
              autoFocus={panel === 'change'}
              onSave={async (name) => {
                const problem = await onSave(name)
                if (!problem) closePanel()
                return problem
              }}
              onCancel={player.nickname ? closePanel : undefined}
            />
          )}
          {player.nickname && panel === 'none' && (
            <>
              <button class="text-button" type="button" onClick={() => setPanel('change')}>
                {t(language, 'nickname.change')}
              </button>
              {hidden && (
                <button
                  class="text-button"
                  type="button"
                  onClick={async () => {
                    if (await onPublic()) closePanel()
                  }}
                >
                  {t(language, 'public.show')}
                </button>
              )}
              {(player.public || player.groups.length === 0) && (
                <button class="text-button" type="button" onClick={() => setPanel('leave')}>
                  {t(language, player.groups.length > 0 ? 'public.hide' : 'nickname.leave')}
                </button>
              )}
            </>
          )}
          {player.nickname && panel === 'leave' && (
            <Question
              language={language}
              note={t(language, player.groups.length > 0 ? 'public.hideNote' : 'nickname.leaveNote')}
              yes={t(language, 'nickname.leaveYes')}
              onCancel={closePanel}
              onConfirm={async () => {
                if (await onLeave()) closePanel()
              }}
            />
          )}
        </section>
      )}

      {player && (player.canJoin || player.nickname) && (
        <section class="board-note" aria-labelledby="groups-heading">
          <h2 id="groups-heading">{t(language, 'groups.title')}</h2>
          <p>{t(language, 'groups.intro')}</p>
          <button class="text-button" type="button" onClick={onNewGroup}>
            {t(language, 'groups.create')}
          </button>
          <button class="text-button" type="button" onClick={onCode}>
            {t(language, 'groups.haveCode')}
          </button>
        </section>
      )}
    </main>
  )
}
