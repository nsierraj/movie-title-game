import { useEffect, useRef, useState } from 'preact/hooks'
import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'

type Props = {
  language: StartLanguage
  onLanguageChange: (lang: StartLanguage) => void
  onPlay: () => void
}

/** contracts/ui-screens.md "Start". */
export function StartScreen({ language, onLanguageChange, onPlay }: Props) {
  const [aboutOpen, setAboutOpen] = useState(false)
  const selected = useRef<HTMLInputElement>(null)

  useEffect(() => {
    selected.current?.focus()
  }, [])

  const option = (lang: StartLanguage, labelKey: 'start.english' | 'start.spanish', tag: string) => (
    <label class="language-option">
      <input
        ref={language === lang ? selected : undefined}
        type="radio"
        name="start-language"
        value={lang}
        checked={language === lang}
        onChange={() => onLanguageChange(lang)}
      />
      <span lang={tag}>{t(language, labelKey)}</span>
    </label>
  )

  return (
    <main class="screen" data-testid="start">
      <h1 class="wordmark">
        {t(language, 'app.title')}
        <span class="tagline">{t(language, 'start.tagline')}</span>
      </h1>
      <fieldset class="language-picker">
        <legend>{t(language, 'start.chooseLanguage')}</legend>
        {option('en', 'start.english', 'en-US')}
        {option('es', 'start.spanish', 'es-MX')}
      </fieldset>
      <button class="button" type="button" onClick={onPlay}>
        {t(language, 'start.play')}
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
