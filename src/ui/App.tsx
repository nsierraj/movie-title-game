// The game shell (specs/002-progression-survival/contracts/ui-screens.md). The server deals,
// scores and remembers everything; this component only shows what the API returns.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { ApiError, createClient, type ApiStatus } from '../api/client.ts'
import type { BoardView, Current, GroupReply, GroupView, InviteView, LevelView, Me, MissedMovie, Player, QuestionView, Replaces, ReportStatus, Results, RevealView, Session } from '../api/types.ts'
import { createSound } from '../audio/sound.ts'
import type { BoardKind } from '../game/board.ts'
import type { FilterChoice, MovieCounts } from '../game/filter.ts'
import type { StartLanguage } from '../game/types.ts'
import { langTag, t, type MessageKey } from '../i18n/index.ts'
import { clearLegacy, loadFilters, loadLanguage, loadMode, loadResultsShown, loadSound, saveBoardGroup, saveFilters, saveLanguage, saveMode, saveResultsShown, saveSound, type Mode } from '../storage/device.ts'
import { BoardScreen } from './BoardScreen.tsx'
import { config } from './config.ts'
import { ConnectionBanner } from './ConnectionBanner.tsx'
import { GROUP_ERRORS, inviteIn, type GroupCall } from './groups.ts'
import { GroupScreen, NewGroupScreen } from './GroupScreen.tsx'
import { InviteScreen } from './InviteScreen.tsx'
import { ProgressScreen } from './ProgressScreen.tsx'
import { QuestionScreen } from './QuestionScreen.tsx'
import type { Recovery } from './RecoveryPanel.tsx'
import { ResultsScreen } from './ResultsScreen.tsx'
import { RevealCard } from './RevealCard.tsx'
import { StartScreen } from './StartScreen.tsx'

type Screen =
  | { kind: 'start' }
  | { kind: 'question'; question: QuestionView; pending: number | null; reveal: RevealView | null }
  | { kind: 'results'; results: Results }
  | { kind: 'progress'; from: Screen; entering?: boolean; /** The player a code just brought here. */ recovered?: string }
  | { kind: 'board'; board: BoardKind; from: Screen }
  | { kind: 'new-group'; from: Screen }
  | { kind: 'group'; id: string; /** Just made. */ made?: GroupView; from: Screen }
  | { kind: 'invite'; code: string | null; from: Screen }

/** First visit, whatever the browser's language. index.html is written in it too. */
const DEFAULT_LANGUAGE: StartLanguage = 'es'

/** `?seed=N` goes to the server, which honors it only in local test runs (contracts/api.md). */
function seedFromUrl(): number | undefined {
  const raw = new URLSearchParams(location.search).get('seed')
  const n = raw === null ? NaN : Number(raw)
  return Number.isInteger(n) && n >= 0 ? n : undefined
}

/** `?now=<time>` sets the server's clock, also only in local test runs (003 research R7). */
function clockFromUrl(): Record<string, string> {
  const now = new URLSearchParams(location.search).get('now')
  return now === null ? {} : { now }
}

/** The language a round was started in, which the interface follows (constitution Principle III). */
function startedIn(current: Current): StartLanguage | null {
  const round = 'question' in current ? current.question : 'reveal' in current ? current.reveal : null
  return round && (round.prompt.lang === 'en-US' ? 'en' : 'es')
}

/** Every finished round leaves a best, some XP or, on a filtered zero, a badge. */
function hasPlayed(me: Me): boolean {
  return me.best.classic !== null || me.best.survival !== null || me.level.xp > 0 || me.badges.some((b) => b.earned)
}

/** The question a reveal belongs to, for redrawing the screen after a reload. */
function questionOf(r: RevealView, choicesLang: QuestionView['choicesLang']): QuestionView {
  return { roundId: r.roundId, mode: r.mode, idx: r.idx, total: r.total, prompt: r.prompt, choicesLang, choices: r.choices.map((c) => c.text), hintsLeft: null, removed: [], hud: r.hud }
}

/** An invite in the address opens first, over whatever the session resumes. */
function firstScreen(): Screen {
  const code = inviteIn(location.hash)
  return code ? { kind: 'invite', code, from: { kind: 'start' } } : { kind: 'start' }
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

/** What the nickname form shows for a refused name (004 contracts/api.md). */
const NAME_ERRORS: Record<string, MessageKey> = {
  'name-invalid': 'nickname.invalid',
  'name-not-allowed': 'nickname.notAllowed',
  'name-taken': 'nickname.taken',
  'name-blocked': 'nickname.blocked',
  'name-changes': 'nickname.changes',
  'daily-limit': 'net.dailyLimit',
}

/** What the recovery form shows for a refused code (007 contracts/api.md). */
const CODE_ERRORS: Record<string, MessageKey> = {
  'code-wrong': 'recovery.wrong',
  'code-same': 'recovery.same',
  'code-tries': 'recovery.tries',
  'daily-limit': 'net.dailyLimit',
}

export function App() {
  const [language, setLanguage] = useState<StartLanguage>(() => loadLanguage() ?? DEFAULT_LANGUAGE)
  const [mode, setMode] = useState<Mode>(loadMode)
  const [filters, setFilters] = useState<FilterChoice>(() => loadFilters(config.filters.decades.map((d) => d.id)))
  const [counts, setCounts] = useState<MovieCounts | null>(null)
  const [screen, setScreen] = useState<Screen>(firstScreen)
  const [level, setLevel] = useState<LevelView | null>(null)
  /** Badges and bests; null until loaded, and again once a round has changed them. */
  const [me, setMe] = useState<Me | null>(null)
  /** The leaderboard nickname. Kept apart from `me`, which each finished round clears. */
  const [player, setPlayer] = useState<Player | null>(null)
  /** Badges earned outside a round, for the start screen's note. */
  const [news, setNews] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [hinting, setHinting] = useState(false)
  const [soundOn, setSoundOn] = useState(loadSound)
  const audio = useMemo(() => createSound(soundOn), [])
  const [netMessage, setNetMessage] = useState<MessageKey | null>(null)
  const backTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  /** The startup call. Play waits for it, so a round never starts without a device ID. */
  const ready = useRef<Promise<unknown> | null>(null)
  /** One `next` at a time: a double tap on "See results" sends one request. */
  const nextBusy = useRef(false)
  /** The screen showing now, for replies that arrive after it changed. */
  const screenKind = useRef<Screen['kind']>(screen.kind)
  screenKind.current = screen.kind

  const client = useMemo(
    () =>
      createClient({
        baseUrl: import.meta.env.VITE_API_URL ?? '',
        extra: clockFromUrl(),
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

  async function startSession(resume: boolean): Promise<Session> {
    const s = await client.session<Session>()
    setMe(s.me)
    setPlayer(s.me.player)
    setCounts(s.movieCounts)
    setNews(s.me.unannounced)
    setLevel(hasPlayed(s.me) ? s.me.level : null)
    // Resume only from the start screen: a late reply must not undo a round already begun.
    if (resume && screenKind.current === 'start') show(s.current)
    if (resume && screenKind.current === 'invite') {
      const from = screenFor(s.current)
      setScreen((prev) => (prev.kind === 'invite' && prev.from.kind === 'start' ? { ...prev, from } : prev))
    }
    return s
  }

  /** Open the round the server says is current, in the language it was started in. */
  function show(current: Current) {
    const lang = startedIn(current)
    if (lang) chooseLanguage(lang)
    setScreen(screenFor(current))
  }

  /** The start screen, with the daily and the badges as they stand now. */
  function goToStart() {
    setScreen({ kind: 'start' })
    if (!me) void startSession(false).catch(handleError)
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
      // Leave the refused question first, or the session's answer couldn't replace it.
      setMe(null)
      setScreen({ kind: 'start' })
      screenKind.current = 'start'
      await startSession(true).catch(() => setNetMessage('net.error'))
      return
    }
    if (err.code === 'too-few-movies') {
      // The catalog changed since the counts loaded. New ones make the start screen explain it.
      setScreen({ kind: 'start' })
      await startSession(false).catch(() => setNetMessage('net.error'))
      return
    }
    if (err.code === 'unknown-device' || err.code === 'not-found') {
      setScreen({ kind: 'start' })
      await startSession(false).catch(() => setNetMessage('net.error'))
      return
    }
    setNetMessage('net.error')
  }

  // Before the screens' own effects: an invite opened from a link needs `ready` right away.
  useLayoutEffect(() => {
    clearLegacy()
    ready.current = startSession(true).catch(handleError)
    // An invite opened where the game already is changes only the address.
    const onHash = () => {
      const code = inviteIn(location.hash)
      if (code) setScreen((prev) => ({ kind: 'invite', code, from: prev.kind === 'invite' ? prev.from : prev }))
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  // A page left open past midnight gets the new daily.
  const nextAt = me?.daily.nextAt
  useEffect(() => {
    if (!nextAt || screen.kind !== 'start') return
    const wait = Date.parse(nextAt) - Date.now()
    const refresh = () => void startSession(false).catch(handleError)
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() >= Date.parse(nextAt)) refresh()
    }
    // Only a wait that makes sense: a wrong device clock must not refresh in a loop.
    const timer = wait > 0 && wait < 27 * 3_600_000 ? setTimeout(refresh, wait + 1000) : undefined
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [nextAt, screen.kind])

  function chooseLanguage(lang: StartLanguage) {
    setLanguage(lang)
    saveLanguage(lang)
  }

  const sound = {
    on: soundOn,
    toggle() {
      setSoundOn(!soundOn)
      saveSound(!soundOn)
      audio.set(!soundOn)
      audio.play('right') // a sample; silent when it was just turned off
    },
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
      const question = await client.post<QuestionView>('/v1/rounds', { mode: chosen, lang: language, filter: filters, seed: seedFromUrl() })
      setNetMessage(null)
      leaveStart()
      setScreen({ kind: 'question', question, pending: null, reveal: null })
    } catch (err) {
      await handleError(err)
    } finally {
      setBusy(false)
    }
  }

  /** Start the daily on offer, or go on with one left unfinished. */
  async function playDaily(date: string) {
    if (busy) return
    setBusy(true)
    try {
      await ready.current
      const current = await client.post<Current>('/v1/daily', { date, lang: language, seed: seedFromUrl() })
      setNetMessage(null)
      leaveStart()
      setMe(null) // its daily status is out of date now
      if ('results' in current) saveResultsShown(current.results.roundId)
      if ('results' in current) setScreen({ kind: 'results', results: current.results })
      else show(current)
    } catch (err) {
      await handleError(err)
    } finally {
      setBusy(false)
    }
  }

  /** Answers wait until the titles are out, so nobody pays for a hint they didn't see. */
  async function hint() {
    if (screen.kind !== 'question' || screen.pending !== null || hinting) return
    const { roundId, idx } = screen.question
    setHinting(true)
    try {
      const question = await client.post<QuestionView>('/v1/rounds/hint', { roundId, idx })
      setScreen((prev) => (prev.kind === 'question' && prev.question.roundId === roundId && prev.question.idx === idx ? { ...prev, question } : prev))
    } catch (err) {
      await handleError(err)
    } finally {
      setHinting(false)
    }
  }

  async function answer(choice: number) {
    if (screen.kind !== 'question' || screen.pending !== null || hinting) return
    const { question } = screen
    audio.wake()
    setScreen({ ...screen, pending: choice })
    try {
      const reveal = await client.post<RevealView>('/v1/rounds/answer', { roundId: question.roundId, idx: question.idx, choice })
      setScreen({ kind: 'question', question, pending: reveal.picked, reveal })
      audio.play(reveal.picked === reveal.correctIdx ? 'right' : 'wrong')
    } catch (err) {
      await handleError(err)
    }
  }

  async function next() {
    if (screen.kind !== 'question' || !screen.reveal || nextBusy.current) return
    const { roundId, idx } = screen.reveal
    nextBusy.current = true
    audio.wake()
    try {
      const res = await client.post<{ question: QuestionView } | { results: Results }>('/v1/rounds/next', { roundId, idx })
      if ('results' in res) {
        saveResultsShown(res.results.roundId)
        setLevel(res.results.level)
        setMe(null)
        setScreen({ kind: 'results', results: res.results })
        audio.play(res.results.levelUp || res.results.newBadges.length > 0 ? 'reward' : 'finish')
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

  async function openProgress(entering = false) {
    // Wait for the startup call: it may resume a round, or be the one creating this device.
    await ready.current
    leaveStart()
    setScreen((prev) => (prev.kind === 'start' || prev.kind === 'results' ? { kind: 'progress', from: prev, entering } : prev))
    if (!me) await startSession(false).catch(handleError)
  }

  async function openBoard(board: BoardKind) {
    await ready.current // as for progress
    leaveStart()
    setScreen((prev) => (prev.kind === 'start' || prev.kind === 'results' ? { kind: 'board', board, from: prev } : prev))
  }

  async function loadBoard(kind: BoardKind, from: number, group: string | null = null): Promise<BoardView | null> {
    try {
      return await client.post<BoardView>('/v1/board', { kind, from, ...(group && { group }) })
    } catch (err) {
      // Taken out of the group: a new session drops it from the list, and the public board shows.
      if (err instanceof ApiError && err.code === 'group-gone') await startSession(false).catch(() => {})
      return null // the screen says so and offers to try again
    }
  }

  async function loadMissed(): Promise<MissedMovie[] | null> {
    try {
      return (await client.post<{ movies: MissedMovie[] }>('/v1/missed', {})).movies
    } catch {
      return null // the screen says so and offers to try again
    }
  }

  const recovery: Recovery = {
    async getCode(replace) {
      try {
        return (await client.post<{ code: string }>('/v1/recovery', { replace })).code
      } catch {
        return null
      }
    },
    async enterCode(code, confirm) {
      try {
        const res = await client.post<{ deviceId: string } | { replaces: Replaces }>('/v1/recovery/use', { code, ...(confirm && { confirm }) })
        if ('replaces' in res) return res
        client.adopt(res.deviceId)
        const s = await startSession(false)
        setNetMessage(null)
        // Back opens what the recovered player left open.
        setScreen({ kind: 'progress', from: screenFor(s.current), recovered: res.deviceId })
        return null
      } catch (err) {
        return { error: (err instanceof ApiError && CODE_ERRORS[err.code]) || 'net.error' }
      }
    },
  }

  const groups: GroupCall = async (action: string, body: Record<string, unknown>): Promise<any> => {
    try {
      await ready.current // an invite can open before this device has an ID
      const res = await client.post<GroupReply | InviteView>(`/v1/groups/${action}`, body)
      if ('player' in res) setPlayer(res.player)
      return res
    } catch (err) {
      if (!(err instanceof ApiError)) return 'net.error'
      if (err.code === 'group-gone') await startSession(false).catch(() => {})
      return GROUP_ERRORS[err.code] ?? NAME_ERRORS[err.code] ?? 'net.error'
    }
  }

  /** The invite has done its job; without it in the address, a reload doesn't ask again. */
  function closeInvite(next: Screen) {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search)
    if (next.kind === 'start') goToStart()
    else leaveTo(next)
  }

  /** Go back to a screen from before. An open round may be in the other language. */
  function leaveTo(from: Screen) {
    if (from.kind === 'question') chooseLanguage(from.question.prompt.lang === 'en-US' ? 'en' : 'es')
    setScreen(from)
  }

  /** Join or rename. On the results screen, also fetch the place the score just got. */
  async function saveNickname(name: string): Promise<MessageKey | null> {
    let saved: Player
    try {
      saved = await client.post<Player>('/v1/nickname', { name })
    } catch (err) {
      return (err instanceof ApiError && NAME_ERRORS[err.code]) || 'net.error'
    }
    const shown = screen.kind === 'results' ? screen : screen.kind === 'board' && screen.from.kind === 'results' ? screen.from : null
    const board = shown?.results.board
    // The place comes first, so the name and place appear, and focus moves, in one step.
    const rank = board?.counts && saved.public ? ((await loadBoard(board.kind, 0))?.you?.rank ?? null) : null
    setPlayer(saved)
    if (shown && board) {
      const results = { ...shown.results, board: { ...board, rank } }
      const update = (s: Screen): Screen =>
        s.kind === 'results' && s.results.roundId === results.roundId ? { ...s, results } : s.kind === 'board' ? { ...s, from: update(s.from) } : s
      setScreen(update)
    }
    return null
  }

  async function leaveBoards(): Promise<boolean> {
    try {
      setPlayer(await client.post<Player>('/v1/nickname/leave', {}))
      return true
    } catch (err) {
      await handleError(err)
      return false
    }
  }

  async function goPublic(): Promise<boolean> {
    try {
      setPlayer(await client.post<Player>('/v1/nickname/public', { public: true }))
      return true
    } catch (err) {
      await handleError(err)
      return false
    }
  }

  let body
  if (screen.kind === 'start') {
    body = (
      <StartScreen
        language={language}
        onLanguageChange={chooseLanguage}
        mode={mode}
        onModeChange={setMode}
        filters={filters}
        onFiltersChange={(choice) => {
          setFilters(choice)
          saveFilters(choice)
        }}
        counts={counts}
        onPlay={() => play(mode)}
        level={level}
        daily={me?.daily ?? null}
        onDaily={playDaily}
        busy={busy}
        news={news}
        onNewsShown={() => void client.post('/v1/me/announced', { badges: news }).catch(() => {})}
        onNewsDismiss={() => setNews([])}
        onProgress={() => void openProgress()}
        onBoard={() => void openBoard('daily')}
        onRecover={me && !hasPlayed(me) ? () => void openProgress(true) : null}
        sound={sound}
      />
    )
  } else if (screen.kind === 'results') {
    body = (
      <ResultsScreen
        language={language}
        results={screen.results}
        onPlayAgain={() => {
          if (screen.results.mode !== 'daily') void play(screen.results.mode)
        }}
        onChange={goToStart}
        onProgress={() => void openProgress()}
        player={player}
        onJoin={saveNickname}
        onBoard={() => void openBoard(screen.results.mode === 'survival' ? 'survival' : 'daily')}
        sound={sound}
      />
    )
  } else if (screen.kind === 'board') {
    body = (
      <BoardScreen
        language={language}
        initial={screen.board}
        player={player}
        load={loadBoard}
        onSave={saveNickname}
        onLeave={leaveBoards}
        onPublic={goPublic}
        onGroup={(id) => setScreen({ kind: 'group', id, from: screen })}
        onNewGroup={() => setScreen({ kind: 'new-group', from: screen })}
        onCode={() => setScreen({ kind: 'invite', code: null, from: screen })}
        onBack={() => (screen.from.kind === 'start' ? goToStart() : leaveTo(screen.from))}
      />
    )
  } else if (screen.kind === 'new-group') {
    body = (
      <NewGroupScreen
        language={language}
        player={player}
        call={groups}
        onCreated={(made) => {
          saveBoardGroup(made.id)
          setScreen({ kind: 'group', id: made.id, made, from: screen.from })
        }}
        onClose={() => setScreen(screen.from)}
      />
    )
  } else if (screen.kind === 'group') {
    body = <GroupScreen key={screen.id} language={language} id={screen.id} initial={screen.made} call={groups} onBack={() => setScreen(screen.from)} />
  } else if (screen.kind === 'invite') {
    const { from } = screen
    body = (
      <InviteScreen
        key={screen.code ?? 'typed'}
        language={language}
        onLanguageChange={chooseLanguage}
        code={screen.code}
        player={player}
        call={groups}
        onJoined={({ id }) => {
          saveBoardGroup(id)
          closeInvite(from.kind === 'board' ? from : { kind: 'board', board: 'daily', from })
        }}
        onClose={() => closeInvite(from)}
      />
    )
  } else if (screen.kind === 'progress') {
    body = (
      <ProgressScreen
        key={screen.recovered ?? 'own'} // starts over after a recovery
        language={language}
        me={me}
        loadMissed={loadMissed}
        hasProgress={me !== null && hasPlayed(me)}
        recovery={recovery}
        entering={screen.entering ?? false}
        recovered={screen.recovered !== undefined}
        onBack={() => leaveTo(screen.from)}
      />
    )
  } else {
    body = (
      <QuestionScreen
        key={`${screen.question.roundId}-${screen.question.idx}`}
        language={language}
        question={screen.question}
        reveal={screen.reveal}
        pending={screen.pending}
        onAnswer={answer}
        hinting={hinting}
        onHint={hint}
        onPause={goToStart}
        sound={sound}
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
