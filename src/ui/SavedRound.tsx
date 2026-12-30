import type { SavedRound as Saved } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t } from '../i18n/index.ts'

type Props = { language: StartLanguage; saved: Saved; busy: boolean; onContinue: () => void }

/** The round the player left, on the start screen. */
export function SavedRound({ language, saved, busy, onContinue }: Props) {
  return (
    <section class="daily saved" aria-labelledby="saved-heading" data-testid="saved">
      <h2 id="saved-heading">{t(language, 'saved.title')}</h2>
      <p>
        {format(language, saved.total === null ? 'saved.survival' : 'saved.classic', {
          n: saved.idx + 1,
          total: saved.total ?? '',
          score: saved.score,
        })}
      </p>
      <button class="button" type="button" onClick={onContinue} aria-disabled={busy ? 'true' : 'false'}>
        {t(language, 'saved.continue')}
      </button>
    </section>
  )
}
