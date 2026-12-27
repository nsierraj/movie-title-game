import { useEffect, useState } from 'preact/hooks'
import catalogJson from '../generated/catalog.json'
import configJson from '../generated/config.json'
import type { GameConfig, PlayableMovie, StartLanguage } from '../game/types.ts'
import { langTag, t } from '../i18n/index.ts'

const catalog = catalogJson as PlayableMovie[]
const config = configJson as GameConfig

type Screen = 'start' | 'question' | 'results'

export function App() {
  const [language, setLanguage] = useState<StartLanguage>('en')
  const [screen] = useState<Screen>('start')

  useEffect(() => {
    document.documentElement.lang = langTag(language)
    document.title = t(language, 'app.title')
  }, [language])

  return (
    <main class="screen" data-screen={screen}>
      <p class="app-title">{t(language, 'app.title')}</p>
      <p class="muted">
        {catalog.length} · {config.classic.questionsPerRound}
      </p>
      <button class="button secondary" type="button" onClick={() => setLanguage(language === 'en' ? 'es' : 'en')}>
        {language}
      </button>
    </main>
  )
}
