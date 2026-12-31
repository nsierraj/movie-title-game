import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { DailyStatus, LevelView, SavedRound as Saved } from '../api/types.ts'
import type { FilterChoice, MovieCounts } from '../game/filter.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import type { Mode } from '../storage/device.ts'
import { Badge } from './Badge.tsx'
import { levelLabel } from './config.ts'
import { Popcorn } from './Palomitas.tsx'
import { DailyCard } from './DailyCard.tsx'
import { FilterPicker, filterState } from './FilterPicker.tsx'
import { LanguageSwitch } from './LanguageSwitch.tsx'
import { SharingNotice } from './SharingNotice.tsx'
import { SavedRound } from './SavedRound.tsx'

type Props = {
  /** Interface language and preselected option: the saved one, else Spanish. */
  language: StartLanguage
  onLanguageChange: (lang: StartLanguage) => void
  filters: FilterChoice
  onFiltersChange: (choice: FilterChoice) => void
  /** Movies per decade and rating; null until the session call returns. */
  counts: MovieCounts | null
  onPlay: (mode: Mode) => void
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
  /** The nickname just chosen on the welcome screen. */
  joined: string | null
  /** In a group, and not told yet that it can see this player's progress. */
  sharing: boolean
  onSharing: (show: boolean) => Promise<boolean>
  /** The Classic or Survival round left unfinished. */
  saved: Saved | null
  onContinue: () => void
  /** The mode chosen with a round saved: ask before dropping it. */
  asking: Mode | null
  onDrop: () => void
  onKeep: () => void
}

const CLAPPER = 'M4 9.5h16V19H4ZM4 9.5l-.8-3.7L18.5 3l.8 3.7ZM9 4.8l2 3.3M14 3.9l2 3.3'
const HEART = 'M12 20S4 15 4 9.5A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 8 1.5C20 15 12 20 12 20Z'

/** contracts/ui-screens.md "Start". */
export function StartScreen({
  language,
  onLanguageChange,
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
  joined,
  sharing,
  onSharing,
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
  const modes = useRef<HTMLDivElement>(null)
  const question = useRef<HTMLParagraphElement>(null)
  const welcomed = useRef<HTMLParagraphElement>(null)
  /** The mode asked about, whose button gets the focus back. */
  const asked = useRef<Mode | null>(null)

  useEffect(() => {
    // What just happened, or the preselected language option.
    ;(welcomed.current ?? focusTarget.current)?.focus()
  }, [])

  useEffect(() => {
    if (news.length > 0) onNewsShown()
  }, [news])

  // Before the paint, so the focus never falls on the page between the two.
  useLayoutEffect(() => {
    if (asking) question.current?.focus()
    else if (asked.current) modes.current?.querySelector<HTMLElement>(`[value=${asked.current}]`)?.focus()
    asked.current = asking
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

  function play(mode: Mode) {
    if (!filterState(filters, counts).tooFew) return onPlay(mode)
    setFiltersOpen(true)
    filterStatus.current?.focus()
  }

  const modeButton = (value: Mode, icon: string) => (
    <button
      class={`mode ${value}`}
      type="button"
      value={value}
      aria-disabled={busy ? 'true' : 'false'}
      onClick={() => play(value)}
    >
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path d={icon} />
      </svg>
      <span class="mode-name">{t(language, `mode.${value}`)}</span> <span>{t(language, `mode.${value}.description`)}</span>
    </button>
  )

  return (
    <main class="screen" data-testid="start">
      {news.length > 0 && <Popcorn />}
      <header class="masthead">
        <h1 class="wordmark">
          {t(language, 'app.title')}
          <span class="tagline">{t(language, 'start.tagline')}</span>
        </h1>
        <LanguageSwitch language={language} onChange={onLanguageChange} chosen={focusTarget} />
      </header>
      {joined !== null && (
        <section class="news">
          <p class="joined" tabIndex={-1} ref={welcomed} data-testid="joined">
            {format(language, 'welcome.joined', { name: joined })}
          </p>
        </section>
      )}
      <div class={news.length > 0 ? 'news' : 'news-empty'}>
        {/* Always in the page, so a note that arrives after the session call is announced. */}
        <div role="status">
          {news.map((id) => (
            <p key={id} class="with-badge">
              <Badge id={id} earned />
              {format(language, 'progress.newSinceLastTime', { name: t(language, `badge.${id}.name` as MessageKey) })}
            </p>
          ))}
        </div>
        {news.length > 0 && (
          <button class="text-button" type="button" onClick={dismiss}>
            {t(language, 'progress.dismiss')}
          </button>
        )}
      </div>
      <SharingNotice
        language={language}
        ask={sharing}
        onChoose={async (show) => {
          if (await onSharing(show)) focusTarget.current?.focus() // the button that had focus is gone
        }}
      />
      {level && (
        <p class="level-line" data-testid="start-level">
          {format(language, 'start.level', { n: level.level, name: levelLabel(level.level, language) })}
        </p>
      )}
      {saved && <SavedRound language={language} saved={saved} busy={busy} onContinue={onContinue} />}
      <DailyCard language={language} daily={daily} busy={busy} onPlay={onDaily} />
      {asking ? (
        <section class="board-note asking" aria-labelledby="drop-question">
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
        <div class="modes" role="group" aria-label={t(language, 'start.chooseMode')} ref={modes}>
          {modeButton('classic', CLAPPER)}
          {modeButton('survival', HEART)}
        </div>
      )}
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
    </main>
  )
}
