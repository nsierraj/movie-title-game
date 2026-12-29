import type { MissedMovie } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t } from '../i18n/index.ts'
import { TitleRows } from './TitleRows.tsx'

type Props = {
  language: StartLanguage
  movies: MissedMovie[]
  /** One round's misses, or every title the player still misses. */
  of: 'round' | 'all'
}

/** specs/006-missed-titles/contracts/ui-screens.md. Closed at first, so a picture of a daily result gives nothing away. */
export function MissedTitles({ language, movies, of }: Props) {
  return (
    <details class="missed" data-testid="missed">
      <summary>{format(language, of === 'round' ? 'missed.round' : 'missed.all', { n: movies.length })}</summary>
      {of === 'all' && <p class="muted">{t(language, movies.length ? 'missed.note' : 'missed.empty')}</p>}
      {movies.length > 0 && (
        // role: Safari drops list semantics when list-style is none.
        <ul role="list">
          {movies.map((m) => (
            <li key={m.movieId}>
              <TitleRows titles={m.titles} language={language} className="missed-titles" />
            </li>
          ))}
        </ul>
      )}
    </details>
  )
}
