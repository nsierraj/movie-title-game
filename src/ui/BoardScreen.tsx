import { useEffect, useRef, useState } from 'preact/hooks'
import type { BoardView, Player } from '../api/types.ts'
import type { BoardKind } from '../game/board.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { clockTime, closingTime } from './board.ts'
import { NicknameForm } from './NicknameForm.tsx'

type Props = {
  language: StartLanguage
  /** The board to open with. */
  initial: BoardKind
  player: Player | null
  /** One part of a board, or null if it can't be shown. */
  load: (kind: BoardKind, from: number) => Promise<BoardView | null>
  onSave: (name: string) => Promise<MessageKey | null>
  /** Resolves to false if it didn't work. */
  onLeave: () => Promise<boolean>
  onBack: () => void
}

/** specs/004-leaderboards/contracts/ui-screens.md "Leaderboard". */
export function BoardScreen({ language, initial, player, load, onSave, onLeave, onBack }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const manage = useRef<HTMLHeadingElement>(null)
  const [kind, setKind] = useState(initial)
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
    const loaded = await load(which, 0)
    if (mine !== request.current) return
    setView(loaded)
    setFailed(loaded === null)
  }

  // A new name, or none, changes the rows.
  useEffect(() => {
    void refresh(kind)
  }, [kind, player?.nickname])

  function choose(next: BoardKind) {
    if (next === kind) return
    setView(null)
    setKind(next)
  }

  async function more() {
    if (!view || loadingMore) return
    const mine = request.current
    setLoadingMore(true)
    const part = await load(kind, view.rows.length)
    setLoadingMore(false)
    if (part && mine === request.current) setView({ ...part, rows: [...view.rows, ...part.rows] })
  }

  /** Close the form or question that had focus. */
  function closePanel() {
    setPanel('none')
    manage.current?.focus()
  }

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
      <div class="board-tabs">
        {tab('daily')}
        {tab('survival')}
      </div>

      <div class="results" role="status" data-testid="board-status">
        {failed && <p>{t(language, 'board.failed')}</p>}
        {!view && !failed && <p>{t(language, 'net.loading')}</p>}
        {view?.you && (
          <p class="highlight" data-testid="board-your-place">
            {format(language, 'board.yourPlace', { rank: view.you.rank })}
          </p>
        )}
        {view && !view.you && view.rows.length > 0 && <p>{t(language, 'board.notOnIt')}</p>}
        {view && view.rows.length === 0 && (
          <p data-testid="board-empty">{t(language, kind === 'daily' ? 'board.emptyDaily' : 'board.emptySurvival')}</p>
        )}
        {view && view.best !== null && <p data-testid="board-best">{format(language, 'results.best', { n: view.best })}</p>}
      </div>
      {failed && (
        <button class="button quiet" type="button" onClick={() => void refresh(kind)}>
          {t(language, 'board.retry')}
        </button>
      )}

      {view && (
        <section class="board" aria-label={t(language, kind === 'daily' ? 'board.daily' : 'board.survival')}>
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
                      <th scope="row">{r.you ? format(language, 'board.you', { name: r.name }) : r.name}</th>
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

      {player && (player.canJoin || player.nickname) && (
        <section class="board-note" aria-labelledby="nickname-heading">
          <h2 id="nickname-heading" tabIndex={-1} ref={manage} data-testid="nickname-heading">
            {player.nickname ? format(language, 'nickname.current', { name: player.nickname }) : t(language, 'nickname.join')}
          </h2>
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
              <button class="text-button" type="button" onClick={() => setPanel('leave')}>
                {t(language, 'nickname.leave')}
              </button>
            </>
          )}
          {player.nickname && panel === 'leave' && (
            <LeaveQuestion
              language={language}
              onCancel={closePanel}
              onConfirm={async () => {
                if (await onLeave()) closePanel()
              }}
            />
          )}
        </section>
      )}
      <button class="button quiet" type="button" onClick={onBack}>
        {t(language, 'progress.back')}
      </button>
    </main>
  )
}

function LeaveQuestion({ language, onConfirm, onCancel }: { language: StartLanguage; onConfirm: () => void; onCancel: () => void }) {
  const note = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    note.current?.focus()
  }, [])
  return (
    <>
      <p tabIndex={-1} ref={note}>
        {t(language, 'nickname.leaveNote')}
      </p>
      <div class="form-actions">
        <button class="button" type="button" onClick={onConfirm}>
          {t(language, 'nickname.leaveYes')}
        </button>
        <button class="button quiet" type="button" onClick={onCancel}>
          {t(language, 'nickname.cancel')}
        </button>
      </div>
    </>
  )
}
