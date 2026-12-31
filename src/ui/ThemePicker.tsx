import { useState } from 'preact/hooks'
import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'
import { loadTheme, THEMES, type Theme } from '../storage/device.ts'
import { chooseTheme } from './theme.ts'

/** Automatic, light or dark, in the More section. */
export function ThemePicker({ language }: { language: StartLanguage }) {
  const [theme, setTheme] = useState(loadTheme)

  function choose(next: Theme) {
    setTheme(next)
    chooseTheme(next)
  }

  return (
    <fieldset class="theme-picker" data-testid="theme-picker">
      <legend>{t(language, 'theme.label')}</legend>
      <div class="theme-options">
        {THEMES.map((value) => (
          <label key={value} class="theme-option">
            <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => choose(value)} />
            {t(language, `theme.${value}`)}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
