// The game shell (specs/002-progression-survival/contracts/ui-screens.md). The server deals,
// scores and remembers everything; this component only shows what the API returns.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { ApiError, createClient, type ApiStatus } from '../api/client.ts'
import type { Current, LevelView, Me, QuestionView, ReportStatus, Results, RevealView, Session } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { langTag, t, type MessageKey } from '../i18n/index.ts'
import { clearLegacy, loadLanguage, loadMode, loadResultsShown, saveLanguage, saveMode, saveResultsShown, type Mode } from '../storage/device.ts'
import { ConnectionBanner } from './ConnectionBanner.tsx'
import { ProgressScreen } from './ProgressScreen.tsx'
import { QuestionScreen } from './QuestionScreen.tsx'
import { ResultsScreen } from './ResultsScreen.tsx'
import { RevealCard } from './RevealCard.tsx'
import { StartScreen } from './StartScreen.tsx'

type Screen =
  | { kind: 'start' }
  | { kind: 'question'; question: QuestionView; pending: number | null; reveal: RevealView | null }
  | { kind: 'results'; results: Results }
  | { kind: 'progress'; from: Screen }

/** First visit: follow the browser, falling back to English. */
function browserLanguage(): StartLanguage {
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language]
  return langs.some((l) => l?.toLowerCase().startsWith('es')) ? 'es' : 'en'
}

/** `?seed=N` goes to the server, which honors it only in local test runs (contracts/api.md). */
function seedFromUrl(): number | undefined {
  const raw = new URLSearchParams(location.search).get('seed')
  const n = raw === null ? NaN : Number(raw)
  return Number.isInteger(n) && n >= 0 ? n : undefined
}

/** The question a reveal belongs to, for redrawing the screen after a reload. */
function questionOf(r: RevealView, choicesLang: QuestionView['choicesLang']): QuestionView {
  return { roundId: r.roundId, idx: r.idx, total: r.total, prompt: r.prompt, choicesLang, choices: r.choices.map((c) => c.text), hud: r.hud }
}

function screenFor(current: Current): Screen {
  if ('question' in current) return { kind: 'question', question: current.question, pending: null, reveal: null }
  if ('reveal' in current) {
    const r = current.reveal
    const choicesLang = r.prompt.lang === 'en-US' ? 'es-MX' : 'en-US'
    return { kind: 'question', question: questionOf(r, choicesLang), pending: r.picked, reveal: r }
  }
  // Results resume only when this browser never displayed them (the reply to `next` was lost).
  if ('results' in current && current.results.roundId !== loadResultsShown()) {
    saveResultsShown(current.results.roundId)
    return { kind: 'results', results: current.results }
  }
  return { kind: 'start' }
}

const ERROR_MESSAGES: Record<string, MessageKey> = {
  'daily-limit': 'net.dailyLimit',
  'too-many-rounds': 'net.tooMany',
}

export function App() {
  const [selected, setSelected] = useState<StartLanguage | null>(loadLanguage)
  const [language, setLanguage] = useState<StartLanguage>(() => selected ?? browserLanguage())
  const [mode, setMode] = useState<Mode>(loadMode)
  const [screen, setScreen] = useState<Screen>({ kind: 'start' })
  const [level, setLevel] = useState<LevelView | null>(null)
  /** Badges and bests; null until loaded, and again once a round has changed them. */
  const [me, setMe] = useState<Me | null>(null)
  /** Badges earned outside a round, for the start screen's note. */
  const [news, setNews] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [netMessage, setNetMessage] = useState<MessageKey | null>(null)
  const backTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  /** The startup call. Play waits for it, so a round never starts without a device ID. */
  const ready = useRef<Promise<void> | null>(null)
  /** One `next` at a time: a double tap on "See results" sends one request. */
  const nextBusy = useRef(false)

  const client = useMemo(
    () =>
      createClient({
        baseUrl: import.meta.env.VITE_API_URL ?? '',
        onStatus: (s: ApiStatus) => {
          clearTimeout(backTimer.current)
          if (s === 'offline') setNetMessage('net.offline')
          else {
            setNetMessage('net.back')
            backTimer.current = setTimeout(() => setNetMessage(null), 3000)
          }
        },
      }),
    [],
  )

  useEffect(() => {
    document.documentElement.lang = langTag(language)
    document.title = t(language, 'app.title')
  }, [language])

  async function startSession(resume: boolean) {
    const s = await client.session<Session>()
    setMe(s.me)
    setNews(s.me.unannounced)
    setLevel(s.me.best.classic !== null || s.me.best.survival !== null ? s.me.level : null)
    // Resume only from the start screen: a late reply must not undo a round already begun.
    if (resume) setScreen((prev) => (prev.kind === 'start' ? screenFor(s.current) : prev))
  }

  /** Map a refused request to what the player sees (contracts/api.md "Errors"). */
  async function handleError(err: unknown) {
    if (!(err instanceof ApiError)) {
      setNetMessage('net.error')
      return
    }
    if (err.code in ERROR_MESSAGES) {
      setNetMessage(ERROR_MESSAGES[err.code])
      return
    }
    if (err.code === 'stale') {
      await startSession(true).catch(() => setNetMessage('net.error'))
      return
    }
    if (err.code === 'unknown-device' || err.code === 'not-found') {
      setScreen({ kind: 'start' })
      await startSession(false).catch(() => setNetMessage('net.error'))
      return
    }
    setNetMessage('net.error')
  }

  useEffect(() => {
    clearLegacy()
    ready.current = startSession(true).catch(handleError)
  }, [])

  function chooseLanguage(lang: StartLanguage) {
    setLanguage(lang)
    setSelected(lang)
    saveLanguage(lang)
  }

  async function play(chosen: Mode) {
    if (busy) return
    chooseLanguage(language)
    setMode(chosen)
    saveMode(chosen)
    setBusy(true)
    try {
      await ready.current
      if (ready.current === null) await startSession(false)
      const question = await client.post<QuestionView>('/v1/rounds', { mode: chosen, lang: language, seed: seedFromUrl() })
      setNetMessage(null)
      leaveStart()
      setScreen({ kind: 'question', question, pending: null, reveal: null })
    } catch (err) {
      await handleError(err)
    } finally {
      setBusy(false)
    }
  }

  async function answer(choice: number) {
    if (screen.kind !== 'question' || screen.pending !== null) return
    const { question } = screen
    setScreen({ ...screen, pending: choice })
    try {
      const reveal = await client.post<RevealView>('/v1/rounds/answer', { roundId: question.roundId, idx: question.idx, choice })
      setScreen({ kind: 'question', question, pending: reveal.picked, reveal })
    } catch (err) {
      await handleError(err)
    }
  }

  async function next() {
    if (screen.kind !== 'question' || !screen.reveal || nextBusy.current) return
    const { roundId, idx } = screen.reveal
    nextBusy.current = true
    try {
      const res = await client.post<{ question: QuestionView } | { results: Results }>('/v1/rounds/next', { roundId, idx })
      if ('results' in res) {
        saveResultsShown(res.results.roundId)
        setLevel(res.results.level)
        setMe(null)
        setScreen({ kind: 'results', results: res.results })
      } else {
        setScreen({ kind: 'question', question: res.question, pending: null, reveal: null })
      }
    } catch (err) {
      await handleError(err)
    } finally {
      nextBusy.current = false
    }
  }

  async function report(): Promise<ReportStatus['status'] | null> {
    if (screen.kind !== 'question' || !screen.reveal) return null
    const { roundId, idx } = screen.reveal
    try {
      return (await client.post<ReportStatus>('/v1/reports', { roundId, idx })).status
    } catch (err) {
      await handleError(err)
      return null
    }
  }

  /** The start screen's note has been seen once the player moves on from it. */
  function leaveStart() {
    if (screen.kind === 'start') setNews([])
  }

  async function openProgress() {
    // Wait for the startup call: it may resume a round, or be the one creating this device.
    await ready.current
    leaveStart()
    setScreen((prev) => (prev.kind === 'start' || prev.kind === 'results' ? { kind: 'progress', from: prev } : prev))
    if (!me) await startSession(false).catch(handleError)
  }

  let body
  if (screen.kind === 'start') {
    body = (
      <StartScreen
        language={language}
        selected={selected}
        onLanguageChange={chooseLanguage}
        mode={mode}
        onModeChange={setMode}
        onPlay={() => play(mode)}
        level={level}
        busy={busy}
        news={news}
        onNewsShown={() => void client.post('/v1/me/announced', { badges: news }).catch(() => {})}
        onNewsDismiss={() => setNews([])}
        onProgress={openProgress}
      />
    )
  } else if (screen.kind === 'results') {
    body = (
      <ResultsScreen
        language={language}
        results={screen.results}
        onPlayAgain={() => play(screen.results.mode)}
        onChange={() => setScreen({ kind: 'start' })}
        onProgress={openProgress}
      />
    )
  } else if (screen.kind === 'progress') {
    body = <ProgressScreen language={language} me={me} onBack={() => setScreen(screen.from)} />
  } else {
    body = (
      <QuestionScreen
        key={`${screen.question.roundId}-${screen.question.idx}`}
        language={language}
        question={screen.question}
        reveal={screen.reveal}
        pending={screen.pending}
        onAnswer={answer}
      >
        {screen.reveal && <RevealCard reveal={screen.reveal} language={language} onNext={next} onReport={report} />}
      </QuestionScreen>
    )
  }

  return (
    <>
      <ConnectionBanner language={language} message={netMessage} />
      {body}
    </>
  )
}
