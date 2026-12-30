import type { Ref } from 'preact'
import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'

type Props = {
  language: StartLanguage
  onChange: (lang: StartLanguage) => void
  /** The chosen option, which takes the focus when the screen opens. */
  chosen: Ref<HTMLInputElement>
}

/** ES / EN on the start screen. It sets the direction of the questions too, so it stays beside Play. */
export function LanguageSwitch({ language, onChange, chosen }: Props) {
  const option = (lang: StartLanguage, name: 'start.english' | 'start.spanish') => (
    <label class="language-option">
      <input
        ref={language === lang ? chosen : undefined}
        type="radio"
        name="start-language"
        value={lang}
        checked={language === lang}
        aria-label={t(language, name)}
        onChange={() => onChange(lang)}
      />
      <span aria-hidden="true">{lang.toUpperCase()}</span>
    </label>
  )
  return (
    <fieldset class="language-switch">
      <legend class="visually-hidden">{t(language, 'start.chooseLanguage')}</legend>
      {option('es', 'start.spanish')}
      {option('en', 'start.english')}
    </fieldset>
  )
}
