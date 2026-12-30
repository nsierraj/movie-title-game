import type { Ref } from 'preact'
import { countMatching, NO_FILTER, RATINGS, type FilterChoice, type MovieCounts } from '../game/filter.ts'
import type { Rating, StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { config } from './config.ts'

const { decades, minMovies } = config.filters
const decadeName = (language: StartLanguage, id: string) => t(language, `filter.decade.${id}` as MessageKey)
const ratingName = (language: StartLanguage, r: Rating) => (r === 'NR' ? t(language, 'filter.notRated') : r)

/** How a choice stands: whether it leaves any movie out, and whether enough are left to play. */
export function filterState(choice: FilterChoice, counts: MovieCounts | null) {
  if (!counts) return { filtered: choice.decades.length + choice.ratings.length > 0, matching: null, tooFew: false }
  const matching = countMatching(counts, choice)
  const filtered = matching < countMatching(counts, NO_FILTER)
  return { filtered, matching, tooFew: filtered && matching < minMovies }
}

type Props = {
  language: StartLanguage
  choice: FilterChoice
  /** null until the session call returns. */
  counts: MovieCounts | null
  onChange: (choice: FilterChoice) => void
  open: boolean
  onToggle: () => void
  /** The button that opens the filters, which stays when "Clear" goes away. */
  toggleRef: Ref<HTMLButtonElement>
  /** Where Play sends focus when too few movies match. */
  statusRef: Ref<HTMLDivElement>
}

/** specs/005-filters/contracts/ui-screens.md "Start". */
export function FilterPicker({ language, choice, counts, onChange, open, onToggle, toggleRef, statusRef }: Props) {
  const { filtered, matching, tooFew } = filterState(choice, counts)
  const names = [choice.decades.map((d) => decadeName(language, d)), choice.ratings.map((r) => ratingName(language, r))]
    .filter((list) => list.length > 0)
    .map((list) => list.join(', '))
    .join(' · ')

  const option = <T extends string>(value: T, all: readonly T[], picked: T[], name: string, only: FilterChoice, save: (next: T[]) => void) => (
    <label class="filter-option" key={value}>
      <input
        type="checkbox"
        checked={picked.includes(value)}
        // Kept in the order shown, whatever order they were picked in.
        onChange={(e) => save(all.filter((x) => (x === value ? e.currentTarget.checked : picked.includes(x))))}
      />
      <span>
        {name}
        {counts && ` (${countMatching(counts, only)})`}
      </span>
    </label>
  )

  return (
    <section class="filters" aria-label={t(language, 'filter.open')} data-testid="filters">
      <div class="filter-line">
        <p data-testid="filter-summary">
          {filtered ? <strong>{format(language, 'filter.active', { choices: names })}</strong> : t(language, 'filter.all')}
        </p>
        <button class="text-button" type="button" ref={toggleRef} aria-expanded={open} aria-controls="filter-options" onClick={onToggle}>
          {t(language, 'filter.open')}
        </button>
      </div>
      {filtered && !tooFew && <p class="muted">{t(language, 'filter.note')}</p>}
      {open && (
        <div id="filter-options" class="filter-options">
          <p class="muted">{t(language, 'filter.scope')}</p>
          <fieldset>
            <legend>{t(language, 'filter.decades')}</legend>
            {decades.map((d) =>
              option(d.id, decades.map((x) => x.id), choice.decades, decadeName(language, d.id), { decades: [d.id], ratings: [] }, (next) =>
                onChange({ ...choice, decades: next }),
              ),
            )}
          </fieldset>
          <fieldset>
            <legend>{t(language, 'filter.ratings')}</legend>
            {RATINGS.map((r) =>
              option(r, RATINGS, choice.ratings, ratingName(language, r), { decades: [], ratings: [r] }, (next) =>
                onChange({ ...choice, ratings: next }),
              ),
            )}
          </fieldset>
        </div>
      )}
      {/* Always in the page, so a change is read out. */}
      <div role="status" tabIndex={-1} ref={statusRef} data-testid="filter-status">
        {(open || tooFew) && matching !== null && <p>{format(language, 'filter.match', { n: matching })}</p>}
        {tooFew && (
          <p class="form-error">
            {format(language, choice.decades.length === 0 ? 'filter.tooFewRating' : 'filter.tooFew', { min: minMovies })}
          </p>
        )}
      </div>
      {filtered && (
        <button class="text-button" type="button" onClick={() => onChange(NO_FILTER)}>
          {t(language, 'filter.clear')}
        </button>
      )}
    </section>
  )
}
