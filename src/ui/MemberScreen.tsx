import { useEffect, useRef, useState } from 'preact/hooks'
import type { MemberView } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { BadgeGrid } from './BadgeGrid.tsx'
import { config } from './config.ts'
import { streakText } from './daily.tsx'
import type { GroupCall } from './groups.ts'
import { LevelProgress } from './LevelProgress.tsx'
import { Palomitas } from './Palomitas.tsx'

type Props = { language: StartLanguage; group: string; member: number; call: GroupCall; onBack: () => void }

/** Someone in one of the player's groups (specs/014-group-progress). */
export function MemberScreen({ language, group, member, call, onBack }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [view, setView] = useState<MemberView | null>(null)
  const [error, setError] = useState<MessageKey | null>(null)

  useEffect(() => {
    void call('member', { id: group, ref: member }).then((res) => (typeof res === 'string' ? setError(res) : setView(res)))
  }, [])
  // Once there is a name to read.
  useEffect(() => {
    if (view) heading.current?.focus()
  }, [view])

  const name = view?.name ?? t(language, 'group.noNickname')
  const progress = view?.progress
  const best = (key: 'progress.bestClassic' | 'progress.bestSurvival', n: number | null) => format(language, key, { n: n ?? t(language, 'member.noBest') })

  return (
    <main class="screen" data-testid="member">
      {view ? (
        <h1 class="score" tabIndex={-1} ref={heading}>
          {name}
        </h1>
      ) : (
        <p role="status">{!error && t(language, 'net.loading')}</p>
      )}
      <p class="form-error" role="alert">
        {error && t(language, error)}
      </p>
      {view && !progress && (
        <div class="with-palomitas">
          <Palomitas mood="sleep" />
          <p data-testid="member-private">{format(language, view.shared === false ? 'member.hidden' : 'member.waiting', { name })}</p>
        </div>
      )}
      {progress && (
        <>
          <section class="results card">
            <LevelProgress level={progress.level} language={language} />
            <p>{best('progress.bestClassic', progress.best.classic)}</p>
            <p>{best('progress.bestSurvival', progress.best.survival)}</p>
            <p>{streakText(language, progress.streak)}</p>
          </section>
          <section aria-labelledby="member-badges">
            <h2 id="member-badges" class="badges-heading">
              {format(language, 'member.badges', { n: progress.badges.length, of: config.badges.length })}
            </h2>
            {progress.badges.length > 0 && <BadgeGrid language={language} badges={progress.badges.map((id) => ({ id, earned: true }))} />}
          </section>
        </>
      )}
      <button class="button quiet" type="button" onClick={onBack}>
        {t(language, 'progress.back')}
      </button>
    </main>
  )
}
