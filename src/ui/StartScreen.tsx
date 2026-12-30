import { useEffect, useRef, useState } from 'preact/hooks'
import type { DailyStatus, LevelView } from '../api/types.ts'
import type { FilterChoice, MovieCounts } from '../game/filter.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import type { Mode } from '../storage/device.ts'
import { levelLabel } from './config.ts'
import { DailyCard } from './DailyCard.tsx'
import { FilterPicker, filterState } from './FilterPicker.tsx'
import { SoundButton, type SoundSetting } from './SoundButton.tsx'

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
  onProgress: () => void
  onBoard: () => void
  /** Enter a recovery code; null once this device has progress. */
  onRecover: (() => void) | null
  sound: SoundSetting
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
  onProgress,
  onBoard,
  onRecover,
  sound,
}: Props) {
  const [aboutOpen, setAboutOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const focusTarget = useRef<HTMLInputElement>(null)
  const filterToggle = useRef<HTMLButtonElement>(null)
  const filterStatus = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // The preselected language option.
    focusTarget.current?.focus()
  }, [])

  useEffect(() => {
    if (news.length > 0) onNewsShown()
  }, [news])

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

  const option = (lang: StartLanguage, labelKey: 'start.english' | 'start.spanish', tag: string) => (
    <label class="language-option">
      <input
        ref={language === lang ? focusTarget : undefined}
        type="radio"
        name="start-language"
        value={lang}
        checked={language === lang}
        onChange={() => onLanguageChange(lang)}
      />
      <span lang={tag}>{t(language, labelKey)}</span>
    </label>
  )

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
      <SoundButton language={language} sound={sound} />
      <h1 class="wordmark">
        {t(language, 'app.title')}
        <span class="tagline">{t(language, 'start.tagline')}</span>
      </h1>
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
      <fieldset class="language-picker">
        <legend>{t(language, 'start.chooseLanguage')}</legend>
        {option('es', 'start.spanish', 'es-MX')}
        {option('en', 'start.english', 'en-US')}
      </fieldset>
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
      <button class="button" type="button" onClick={play} aria-disabled={busy ? 'true' : 'false'}>
        {busy ? t(language, 'net.loading') : t(language, 'start.play')}
      </button>
      <button class="text-button" type="button" onClick={onBoard}>
        {t(language, 'board.title')}
      </button>
      <button class="text-button" type="button" onClick={onProgress}>
        {t(language, 'start.progress')}
      </button>
      {onRecover && (
        <button class="text-button" type="button" onClick={onRecover}>
          {t(language, 'recovery.enter')}
        </button>
      )}
      <button
        class="text-button"
        type="button"
        aria-expanded={aboutOpen}
        aria-controls="about"
        onClick={() => setAboutOpen(!aboutOpen)}
      >
        {t(language, 'start.about')}
      </button>
      {aboutOpen && (
        <p id="about" class="about">
          {t(language, 'about.body')}
        </p>
      )}
    </main>
  )
}
