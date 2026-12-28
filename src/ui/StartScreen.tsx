import { useEffect, useRef, useState } from 'preact/hooks'
import type { LevelView } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import type { Mode } from '../storage/device.ts'
import { levelLabel } from './config.ts'

type Props = {
  /** Interface language: the saved one, else the browser's. */
  language: StartLanguage
  /** The option to show as chosen; null on a first visit (contracts/ui-screens.md "Start"). */
  selected: StartLanguage | null
  onLanguageChange: (lang: StartLanguage) => void
  /** The mode last played, Classic on a first visit. Saved on Play. */
  mode: Mode
  onModeChange: (mode: Mode) => void
  onPlay: () => void
  /** Shown only after the first finished round; null until the session call returns. */
  level: LevelView | null
  /** True while Play waits for the server. */
  busy: boolean
  /** Badges earned outside a round since the last visit. */
  news: string[]
  /** The note is on screen, so the server can stop listing them. */
  onNewsShown: () => void
  onNewsDismiss: () => void
  onProgress: () => void
}

/** contracts/ui-screens.md "Start". */
export function StartScreen({
  language,
  selected,
  onLanguageChange,
  mode,
  onModeChange,
  onPlay,
  level,
  busy,
  news,
  onNewsShown,
  onNewsDismiss,
  onProgress,
}: Props) {
  const [aboutOpen, setAboutOpen] = useState(false)
  const focusTarget = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // The preselected option, or the first option when none is preselected.
    focusTarget.current?.focus()
  }, [])

  useEffect(() => {
    if (news.length > 0) onNewsShown()
  }, [news])

  function dismiss() {
    onNewsDismiss()
    focusTarget.current?.focus() // the button that had focus is gone
  }

  const option = (lang: StartLanguage, labelKey: 'start.english' | 'start.spanish', tag: string) => (
    <label class="language-option">
      <input
        ref={(selected ?? 'en') === lang ? focusTarget : undefined}
        type="radio"
        name="start-language"
        value={lang}
        checked={selected === lang}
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
        {option('en', 'start.english', 'en-US')}
        {option('es', 'start.spanish', 'es-MX')}
      </fieldset>
      <fieldset class="mode-picker">
        <legend>{t(language, 'start.chooseMode')}</legend>
        {modeOption('classic')}
        {modeOption('survival')}
      </fieldset>
      <button class="button" type="button" onClick={onPlay} aria-disabled={busy ? 'true' : 'false'}>
        {busy ? t(language, 'net.loading') : t(language, 'start.play')}
      </button>
      <button class="text-button" type="button" onClick={onProgress}>
        {t(language, 'start.progress')}
      </button>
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
