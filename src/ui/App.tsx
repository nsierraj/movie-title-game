import { useEffect, useMemo, useState } from 'preact/hooks'
import catalogJson from '../generated/catalog.json'
import configJson from '../generated/config.json'
import { dealRound } from '../game/deal.ts'
import { createRng } from '../game/random.ts'
import { answer, correctCount, currentQuestion, next, startRound, type RoundState } from '../game/round.ts'
import type { GameConfig, PlayableMovie, StartLanguage } from '../game/types.ts'
import { langTag, t } from '../i18n/index.ts'
import { QuestionScreen } from './QuestionScreen.tsx'
import { ResultsScreen } from './ResultsScreen.tsx'
import { RevealCard } from './RevealCard.tsx'
import { StartScreen } from './StartScreen.tsx'

const catalog = catalogJson as PlayableMovie[]
const config = configJson as GameConfig

/** First visit: follow the browser, falling back to English. */
function browserLanguage(): StartLanguage {
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language]
  return langs.some((l) => l?.toLowerCase().startsWith('es')) ? 'es' : 'en'
}

/** `?seed=N` makes dealing repeatable (used by tests); otherwise random. */
function seedFromUrl(): number | undefined {
  const raw = new URLSearchParams(location.search).get('seed')
  const n = raw === null ? NaN : Number(raw)
  return Number.isInteger(n) && n >= 0 ? n : undefined
}

export function App() {
  const [language, setLanguage] = useState<StartLanguage>(browserLanguage)
  const [round, setRound] = useState<RoundState | null>(null)
  const rng = useMemo(() => createRng(seedFromUrl()), [])

  useEffect(() => {
    document.documentElement.lang = langTag(language)
    document.title = t(language, 'app.title')
  }, [language])

  function play() {
    const questions = dealRound(catalog, config, {}, language, rng)
    setRound(startRound(questions, language))
  }

  if (round === null) {
    return <StartScreen language={language} onLanguageChange={setLanguage} onPlay={play} />
  }

  if (round.phase === 'results') {
    return (
      <ResultsScreen
        language={language}
        correct={correctCount(round)}
        total={round.questions.length}
        onPlayAgain={play}
        onChangeLanguage={() => setRound(null)}
      />
    )
  }

  const question = currentQuestion(round)
  const picked = round.answers[round.index]
  return (
    <QuestionScreen
      key={round.index}
      question={question}
      index={round.index}
      total={round.questions.length}
      language={language}
      picked={picked}
      onAnswer={(i) => setRound((prev) => (prev ? answer(prev, i) : prev))}
    >
      {round.phase === 'reveal' && picked !== null && (
        <RevealCard
          question={question}
          picked={picked}
          language={language}
          isLast={round.index === round.questions.length - 1}
          onNext={() => setRound((prev) => (prev ? next(prev) : prev))}
        />
      )}
    </QuestionScreen>
  )
}
