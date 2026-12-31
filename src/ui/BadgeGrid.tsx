import { useRef, useState } from 'preact/hooks'
import type { Me } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { Badge } from './Badge.tsx'

type Item = Pick<Me['badges'][number], 'id' | 'earned' | 'progress'>

/** Every badge as a picture. A tap opens its name, how to earn it and the progress so far. */
export function BadgeGrid({ language, badges }: { language: StartLanguage; badges: Item[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [shown, setShown] = useState(badges[0])
  const name = (b: Item) => t(language, `badge.${b.id}.name` as MessageKey)
  const status = (b: Item) =>
    b.earned
      ? `✓ ${t(language, 'progress.earned')}`
      : t(language, 'progress.notEarned') + (b.progress ? ` · ${format(language, 'progress.count', b.progress)}` : '')

  return (
    <>
      {/* role: Safari drops list semantics when list-style is none. */}
      <ul class="badges" role="list" data-testid="badges">
        {badges.map((b) => (
          <li key={b.id}>
            <button
              type="button"
              data-testid={`badge-${b.id}`}
              aria-haspopup="dialog"
              onClick={() => {
                setShown(b)
                dialog.current?.showModal()
              }}
            >
              <Badge id={b.id} earned={b.earned} />
              {name(b)} <span class="visually-hidden">{status(b)}</span>
            </button>
          </li>
        ))}
      </ul>
      <dialog
        class="sheet"
        ref={dialog}
        aria-labelledby="badge-name"
        data-testid="badge-detail"
        // Only the backdrop is the dialog itself; its content fills the rest.
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div>
          <Badge id={shown.id} earned={shown.earned} />
          <h2 id="badge-name">{name(shown)}</h2>
          <p>{t(language, `badge.${shown.id}.condition` as MessageKey)}</p>
          <p class={shown.earned ? 'badge-status is-earned' : 'badge-status'}>{status(shown)}</p>
          <button class="button" type="button" onClick={() => dialog.current?.close()}>
            {t(language, 'progress.dismiss')}
          </button>
        </div>
      </dialog>
    </>
  )
}
