import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { DailyStatus, LevelView, SavedRound as Saved } from '../api/types.ts'
import type { FilterChoice, MovieCounts } from '../game/filter.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import type { Mode } from '../storage/device.ts'
import { levelLabel } from './config.ts'
import { DailyCard } from './DailyCard.tsx'
import { FilterPicker, filterState } from './FilterPicker.tsx'
import { LanguageSwitch } from './LanguageSwitch.tsx'
import { SavedRound } from './SavedRound.tsx'

type Props = {
  /** Interface language and preselected option: the saved one, else Spanish. */
  language: StartLanguage
  onLanguageChange: (lang: StartLanguage) => void
  /** The mode last played, Classic on a first visit. Saved on Play. */
  mode: Mode
  onModeChange: (mode: Mode) => void
  filters: FilterChoice
  onFiltersChange: (choice: FilterChoice) => void
  /** Movies per decade and rating; null until the session call returns. */
  counts: MovieCounts | null
  onPlay: () => void
  /** Shown only after the first finished round; null until the session call returns. */
  level: LevelView | null
  /** Today's challenge; null until the session call returns. */
  daily: DailyStatus | null
  onDaily: (date: string) => void
  /** True while Play waits for the server. */
  busy: boolean
  /** Badges earned outside a round since the last visit. */
  news: string[]
  /** The note is on screen, so the server can stop listing them. */
  onNewsShown: () => void
  onNewsDismiss: () => void
  /** The Classic or Survival round left unfinished. */
  saved: Saved | null
  onContinue: () => void
  /** Play was pressed with a round saved: ask before dropping it. */
  asking: boolean
  onDrop: () => void
  onKeep: () => void
}

/** contracts/ui-screens.md "Start". */
export function StartScreen({
  language,
  onLanguageChange,
  mode,
  onModeChange,
  filters,
  onFiltersChange,
  counts,
  onPlay,
  level,
  daily,
  onDaily,
  busy,
  news,
  onNewsShown,
  onNewsDismiss,
  saved,
  onContinue,
  asking,
  onDrop,
  onKeep,
}: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const focusTarget = useRef<HTMLInputElement>(null)
  const filterToggle = useRef<HTMLButtonElement>(null)
  const filterStatus = useRef<HTMLDivElement>(null)
  const playButton = useRef<HTMLButtonElement>(null)
  const question = useRef<HTMLParagraphElement>(null)
  const wasAsking = useRef(false)

  useEffect(() => {
    // The preselected language option.
    focusTarget.current?.focus()
  }, [])

  useEffect(() => {
    if (news.length > 0) onNewsShown()
  }, [news])

  // Before the paint, so the focus never falls on the page between the two.
  useLayoutEffect(() => {
    if (asking) question.current?.focus()
    else if (wasAsking.current) playButton.current?.focus()
    wasAsking.current = asking
  }, [asking])

  function dismiss() {
    onNewsDismiss()
    focusTarget.current?.focus() // the button that had focus is gone
  }

  function changeFilters(choice: FilterChoice) {
    onFiltersChange(choice)
    // "Clear" goes away with the filters.
    if (choice.decades.length + choice.ratings.length === 0 && document.activeElement?.tagName === 'BUTTON') filterToggle.current?.focus()
  }

  function play() {
    if (!filterState(filters, counts).tooFew) return onPlay()
    setFiltersOpen(true)
    filterStatus.current?.focus()
  }

  const modeOption = (value: Mode) => (
    <label class="mode-option">
      <input
        type="radio"
        name="mode"
        value={value}
        checked={mode === value}
        aria-labelledby={`mode-${value}`}
        aria-describedby={`mode-${value}-description`}
        onChange={() => onModeChange(value)}
      />
      <span class="mode-text">
        <span class="mode-name" id={`mode-${value}`}>
          {t(language, `mode.${value}`)}
        </span>
        <span class="mode-description" id={`mode-${value}-description`}>
          {t(language, `mode.${value}.description`)}
        </span>
      </span>
    </label>
  )

  return (
    <main class="screen" data-testid="start">
      <header class="masthead">
        <h1 class="wordmark">
          {t(language, 'app.title')}
          <span class="tagline">{t(language, 'start.tagline')}</span>
        </h1>
        <LanguageSwitch language={language} onChange={onLanguageChange} chosen={focusTarget} />
      </header>
      <div class={news.length > 0 ? 'news' : 'news-empty'}>
        {/* Always in the page, so a note that arrives after the session call is announced. */}
        <div role="status">
          {news.map((id) => (
            <p key={id}>{format(language, 'progress.newSinceLastTime', { name: t(language, `badge.${id}.name` as MessageKey) })}</p>
          ))}
        </div>
        {news.length > 0 && (
          <button class="text-button" type="button" onClick={dismiss}>
            {t(language, 'progress.dismiss')}
          </button>
        )}
      </div>
      {level && (
        <p class="level-line" data-testid="start-level">
          {format(language, 'start.level', { n: level.level, name: levelLabel(level.level, language) })}
        </p>
      )}
      {saved && <SavedRound language={language} saved={saved} busy={busy} onContinue={onContinue} />}
      <DailyCard language={language} daily={daily} busy={busy} onPlay={onDaily} />
      <fieldset class="mode-picker">
        <legend>{t(language, 'start.chooseMode')}</legend>
        {modeOption('classic')}
        {modeOption('survival')}
      </fieldset>
      <FilterPicker
        language={language}
        choice={filters}
        counts={counts}
        onChange={changeFilters}
        open={filtersOpen}
        onToggle={() => setFiltersOpen(!filtersOpen)}
        toggleRef={filterToggle}
        statusRef={filterStatus}
      />
      {asking ? (
        <section class="board-note" aria-labelledby="drop-question">
          <p id="drop-question" tabIndex={-1} ref={question} data-testid="question-note">
            {t(language, 'saved.ask')}
          </p>
          <button class="button" type="button" onClick={onContinue} aria-disabled={busy ? 'true' : 'false'}>
            {t(language, 'saved.keep')}
          </button>
          <button class="button quiet" type="button" onClick={onDrop} aria-disabled={busy ? 'true' : 'false'}>
            {t(language, 'saved.drop')}
          </button>
          <button class="text-button" type="button" onClick={onKeep}>
            {t(language, 'nickname.cancel')}
          </button>
        </section>
      ) : (
        <button class="button" type="button" ref={playButton} onClick={play} aria-disabled={busy ? 'true' : 'false'}>
          {busy ? t(language, 'net.loading') : t(language, 'start.play')}
        </button>
      )}
    </main>
  )
}
