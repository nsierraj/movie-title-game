// The game shell (specs/002-progression-survival/contracts/ui-screens.md). The server deals,
// scores and remembers everything; this component only shows what the API returns.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { ApiError, createClient, type ApiStatus } from '../api/client.ts'
import { loadDeviceId } from '../api/device.ts'
import type { BoardView, Current, GroupReply, GroupView, InviteView, LevelView, Me, MissedMovie, Player, QuestionView, Replaces, ReportStatus, Results, RevealView, SavedRound, Session } from '../api/types.ts'
import { createSound } from '../audio/sound.ts'
import type { BoardKind } from '../game/board.ts'
import type { FilterChoice, MovieCounts } from '../game/filter.ts'
import type { StartLanguage } from '../game/types.ts'
import { deviceLanguage, langTag, t, type MessageKey } from '../i18n/index.ts'
import { clearLegacy, forgetPlayer, loadFilters, loadLanguage, loadResultsShown, loadSound, loadWelcomeDue, saveBoardGroup, saveFilters, saveLanguage, saveResultsShown, saveSound, saveWelcome, type Mode } from '../storage/device.ts'
import { BoardScreen } from './BoardScreen.tsx'
import { config } from './config.ts'
import { ConnectionBanner } from './ConnectionBanner.tsx'
import { GROUP_ERRORS, inviteIn, type GroupCall } from './groups.ts'
import { GroupScreen, NewGroupScreen } from './GroupScreen.tsx'
import { InviteScreen } from './InviteScreen.tsx'
import { MemberScreen } from './MemberScreen.tsx'
import { Menu, type Section } from './Menu.tsx'
import { MoreScreen } from './MoreScreen.tsx'
import { ProgressScreen } from './ProgressScreen.tsx'
import { QuestionScreen } from './QuestionScreen.tsx'
import type { Recovery } from './RecoveryPanel.tsx'
import { ResultsScreen } from './ResultsScreen.tsx'
import { RevealCard } from './RevealCard.tsx'
import { StartScreen } from './StartScreen.tsx'
import { WelcomeScreen } from './WelcomeScreen.tsx'

type Screen =
  | { kind: 'welcome' }
  | { kind: 'start'; /** Just chose a nickname on the welcome screen. */ joined?: boolean }
  | { kind: 'question'; question: QuestionView; pending: number | null; reveal: RevealView | null }
  | { kind: 'results'; /** Not shown before. */ fresh?: boolean }
  | { kind: 'progress'; /** A code just brought this player here. */ recovered?: boolean }
  | { kind: 'board'; board: BoardKind }
  | { kind: 'more'; /** To type a recovery code. */ entering?: boolean }
  | { kind: 'new-group' }
  | { kind: 'group'; id: string; /** Just made. */ made?: GroupView }
  | { kind: 'member'; group: string; ref: number; from: Screen }
  | { kind: 'invite'; code: string | null; from: Screen }

/** What the browser's history remembers of a screen, so the phone's Back button works (012 step 1). */
type Place = 'start' | 'round' | 'results' | 'board' | 'progress' | 'more' | 'inside'

function placeOf(screen: Screen): Place {
  if (screen.kind === 'welcome') return 'start'
  if (screen.kind === 'question') return 'round'
  if (screen.kind === 'new-group' || screen.kind === 'group' || screen.kind === 'member' || screen.kind === 'invite') return 'inside'
  return screen.kind
}

/** The menu's section a screen belongs to. */
function sectionOf(screen: Screen): Section {
  const place = placeOf(screen)
  if (place === 'inside') return 'board'
  return place === 'board' || place === 'progress' || place === 'more' ? place : 'play'
}

/** The place the current history entry stands for; undefined on a new visit and on a link. */
function placeNow(): Place | undefined {
  return (history.state as { at?: Place } | null)?.at
}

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

/**
 * An invite in the address opens first, over whatever the session resumes. A reload stays in its section.
 * Whether the player is new is known before the session call, so the start screen never flashes by.
 */
function firstScreen(): Screen {
  const home: Screen = loadWelcomeDue(loadDeviceId() === null) ? { kind: 'welcome' } : { kind: 'start' }
  const code = inviteIn(location.hash)
  if (code) return { kind: 'invite', code, from: home }
  const at = placeNow()
  if (at === 'board' || at === 'inside') return { kind: 'board', board: 'daily' }
  return at === 'progress' || at === 'more' ? { kind: at } : home
}

/** What the start screen says of the round on show; null for a daily, which has its own card. */
function savedFrom({ roundId, mode, idx, total, hud }: QuestionView | RevealView): SavedRound | null {
  return mode === 'daily' ? null : { roundId, mode, idx, total, score: hud.score }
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
  const [language, setLanguage] = useState<StartLanguage>(() => loadLanguage() ?? deviceLanguage(navigator.languages))
  const [filters, setFilters] = useState<FilterChoice>(() => loadFilters(config.filters.decades.map((d) => d.id)))
  const [counts, setCounts] = useState<MovieCounts | null>(null)
  const [screen, setScreen] = useState<Screen>(firstScreen)
  const [level, setLevel] = useState<LevelView | null>(null)
  /** Badges and bests; null until loaded, and again once a round has changed them. */
  const [me, setMeState] = useState<Me | null>(null)
  /** The leaderboard nickname. Kept apart from `me`, which each finished round clears. */
  const [player, setPlayer] = useState<Player | null>(null)
  /** The Classic or Survival round to go on with. */
  const [saved, setSavedState] = useState<SavedRound | null>(null)
  /** The mode chosen with a round saved. */
  const [asking, setAsking] = useState<Mode | null>(null)
  /** The latest results, for its screen and for Back from the leaderboard. */
  const [results, setResults] = useState<Results | null>(null)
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
  /** What is showing and known now, for replies that arrive after it changed. */
  const now = useRef({ screen, me, saved })
  now.current.screen = screen
  /** Counts the changes of screen. A reply to a request from before one must not undo it. */
  const visit = useRef(0)

  function setMe(value: Me | null) {
    now.current.me = value
    setMeState(value)
  }
  function setSaved(value: SavedRound | null) {
    now.current.saved = value
    setSavedState(value)
  }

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
    const at = visit.current
    const before = loadDeviceId()
    const s = await client.session<Session>()
    const gone = before !== null && before !== s.deviceId
    if (gone) forgetPlayer()
    setMe(s.me)
    setSaved(s.me.saved)
    setPlayer(s.me.player)
    if (s.me.player.nickname !== null) named()
    setCounts(s.movieCounts)
    setNews(s.me.unannounced)
    setLevel(hasPlayed(s.me) ? s.me.level : null)
    const shown = now.current.screen
    // Resume only if the player hasn't moved: a late reply must not undo a round already begun.
    if (visit.current === at && shown.kind === 'start') {
      if (gone) open({ kind: 'welcome' }, true)
      else if (resume) show(s.current)
    }
    if (resume && shown.kind === 'invite' && shown.from.kind === 'start') setScreen({ ...shown, from: screenFor(s.current) })
    return s
  }

  /** The player has a nickname, from here or another device: nothing left to welcome them to. */
  function named() {
    saveWelcome('done')
    const { screen } = now.current
    if (screen.kind === 'welcome') open({ kind: 'start' }, true)
    else if (screen.kind === 'invite' && screen.from.kind === 'welcome') setScreen({ ...screen, from: { kind: 'start' } })
  }

  /** The screen for what the server says is open. */
  function screenFor(current: Current): Screen {
    if ('question' in current) return { kind: 'question', question: current.question, pending: null, reveal: null }
    if ('reveal' in current) {
      const r = current.reveal
      const choicesLang = r.prompt.lang === 'en-US' ? 'es-MX' : 'en-US'
      return { kind: 'question', question: questionOf(r, choicesLang), pending: r.picked, reveal: r }
    }
    // Results resume only when this browser never displayed them (the reply to `next` was lost).
    if ('results' in current && current.results.roundId !== loadResultsShown()) {
      keepResults(current.results)
      return { kind: 'results', fresh: true }
    }
    return { kind: 'start' }
  }

  function keepResults(r: Results) {
    saveResultsShown(r.roundId)
    setResults(r)
  }

  /** Open the round the server says is current, in the language it was started in. */
  function show(current: Current) {
    const lang = startedIn(current)
    if (lang) chooseLanguage(lang)
    const next = screenFor(current)
    // Nothing to resume: not a change of screen, so a Play already pressed goes ahead.
    if (next.kind !== 'start') open(next)
  }

  /** Every change of screen goes through here. It keeps the round being left, and the history. */
  function enter(next: Screen, replace = false) {
    const from = now.current.screen
    visit.current++
    if (from.kind === 'question') {
      setSaved(savedFrom(from.reveal ?? from.question) ?? now.current.saved)
      setMe(null) // the daily's status and the points are out of date
    }
    if (from.kind === 'start' && next.kind !== 'start') setNews([]) // seen
    if (from.kind === 'welcome') saveWelcome('done') // answered, or passed over with the menu
    setAsking(null)
    const at = placeOf(next)
    const here = placeNow()
    // A round, its results on the way to another, and a group leave no entry of their own to come back to.
    const spent = here === 'round' || here === 'inside' || (here === 'results' && (at === 'round' || at === 'start'))
    if (replace || spent || here === at) history.replaceState({ at }, '')
    else history.pushState({ at }, '')
    now.current.screen = next
    setScreen(next)
    // Each screen takes the focus, but a long one could keep the scroll of the one before.
    scrollTo(0, 0)
  }

  function open(next: Screen, replace = false) {
    enter(next, replace)
    if (next.kind === 'start' || next.kind === 'progress' || next.kind === 'more') void refresh()
  }

  /** Load the player's progress again if a round changed it. */
  async function refresh() {
    await ready.current
    if (!now.current.me) await startSession(false).catch((err) => handleError(err))
  }

  /** The menu, from any screen. */
  function go(section: Section) {
    if (section === 'play') open({ kind: 'start' })
    else if (section === 'board') open({ kind: 'board', board: 'daily' })
    else open({ kind: section })
  }

  /**
   * Map a refused request to what the player sees (contracts/api.md "Errors").
   * `left`: the player has moved on from the screen that asked.
   */
  async function handleError(err: unknown, left = false) {
    if (!(err instanceof ApiError)) {
      setNetMessage('net.error')
      return
    }
    if (err.code in ERROR_MESSAGES) {
      setNetMessage(ERROR_MESSAGES[err.code])
      return
    }
    if (left) {
      setMe(null)
      if (now.current.screen.kind !== 'question') await refresh()
      return
    }
    if (err.code === 'stale' || err.code === 'too-few-movies' || err.code === 'unknown-device' || err.code === 'not-found') {
      // Leave the refused question first, or the session's answer couldn't replace it. After
      // too-few-movies, the new counts make the start screen explain it.
      const gone = err.code === 'unknown-device'
      if (gone) forgetPlayer()
      enter({ kind: gone ? 'welcome' : 'start' })
      await startSession(err.code === 'stale').catch(() => setNetMessage('net.error'))
      return
    }
    setNetMessage('net.error')
  }

  /** The phone's Back button, and Forward. */
  const back = useRef(() => {})
  back.current = () => {
    if (inviteIn(location.hash)) return // a link was opened: `hashchange` shows it
    const at = placeNow()
    const { screen } = now.current
    // Two entries of one section in a row: go past both, so no press seems to do nothing.
    if (at === placeOf(screen) && sectionOf(screen) !== 'play') return history.back()
    if (at === 'start' && screen.kind === 'start') return history.back()
    if (at === 'round' && screen.kind === 'invite' && screen.from.kind === 'question') return leaveTo(screen.from)
    if (at === 'results' && results) open({ kind: 'results' }, true)
    else if (at === 'board' || at === 'inside') open({ kind: 'board', board: 'daily' }, true)
    else if (at === 'progress' || at === 'more') open({ kind: at }, true)
    else open({ kind: 'start' }, true)
  }

  // Before the screens' own effects: an invite opened from a link needs `ready` right away.
  useLayoutEffect(() => {
    clearLegacy()
    const at = placeNow()
    const opened = now.current.screen
    if (opened.kind === 'welcome' || (opened.kind === 'invite' && opened.from.kind === 'welcome')) saveWelcome('due')
    if (opened.kind !== 'invite') history.replaceState({ at: placeOf(opened) }, '')
    // A new visit goes on with the round; a reload does so only if that is where the player was.
    ready.current = startSession(at === undefined || at === 'round' || opened.kind === 'invite').catch((err) => handleError(err))
    // An invite opened where the game already is changes only the address.
    const onHash = () => {
      const code = inviteIn(location.hash)
      const prev = now.current.screen
      if (code) setScreen({ kind: 'invite', code, from: prev.kind === 'invite' ? prev.from : prev })
    }
    const onPop = () => back.current()
    addEventListener('hashchange', onHash)
    addEventListener('popstate', onPop)
    return () => {
      removeEventListener('hashchange', onHash)
      removeEventListener('popstate', onPop)
    }
  }, [])

  // A page left open past midnight gets the new daily.
  const nextAt = me?.daily.nextAt
  useEffect(() => {
    if (!nextAt || screen.kind !== 'start') return
    const wait = Date.parse(nextAt) - Date.now()
    const refresh = () => void startSession(false).catch((err) => handleError(err))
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

  /** `drop`: the player agreed to lose the saved round. */
  async function play(chosen: Mode, drop = false) {
    if (busy) return
    const at = visit.current
    chooseLanguage(language)
    setBusy(true)
    try {
      await ready.current
      if (visit.current !== at) return // the session opened the round left unfinished, or the player moved on
      if (now.current.saved && !drop) {
        if (screen.kind !== 'start') open({ kind: 'start' })
        setAsking(chosen)
        return
      }
      const question = await client.post<QuestionView>('/v1/rounds', { mode: chosen, lang: language, filter: filters, seed: seedFromUrl() })
      setNetMessage(null)
      setSaved(savedFrom(question))
      if (visit.current === at) open({ kind: 'question', question, pending: null, reveal: null })
    } catch (err) {
      await handleError(err, visit.current !== at)
    } finally {
      setBusy(false)
    }
  }

  /** Go on with the saved round. */
  async function continueRound() {
    if (busy) return
    const at = visit.current
    setBusy(true)
    try {
      const current = await client.post<Current>('/v1/rounds/resume', {})
      setNetMessage(null)
      if (visit.current !== at) return
      if ('question' in current || 'reveal' in current) return show(current)
      // It ended or was replaced in another tab.
      setAsking(null)
      setSaved(null)
      await startSession(false)
    } catch (err) {
      await handleError(err, visit.current !== at)
    } finally {
      setBusy(false)
    }
  }

  /** Start the daily on offer, or go on with one left unfinished. */
  async function playDaily(date: string) {
    if (busy) return
    const at = visit.current
    setBusy(true)
    try {
      await ready.current
      if (visit.current !== at) return
      const current = await client.post<Current>('/v1/daily', { date, lang: language, seed: seedFromUrl() })
      setNetMessage(null)
      setMe(null) // its daily status is out of date now
      if (visit.current !== at) return void refresh()
      if ('results' in current) {
        keepResults(current.results)
        open({ kind: 'results' })
      } else show(current)
    } catch (err) {
      await handleError(err, visit.current !== at)
    } finally {
      setBusy(false)
    }
  }

  /** The question a reply belongs to is still the one on show. */
  function onShow({ roundId, idx }: { roundId: string; idx: number }): boolean {
    const { screen } = now.current
    return screen.kind === 'question' && screen.question.roundId === roundId && screen.question.idx === idx
  }

  /** A reply moved on a round the player has left: the start screen should say where it stands. */
  function follow(q: QuestionView | RevealView) {
    if (now.current.saved?.roundId === q.roundId) setSaved(savedFrom(q))
  }

  /** Answers wait until the titles are out, so nobody pays for a hint they didn't see. */
  async function hint() {
    if (screen.kind !== 'question' || screen.pending !== null || hinting) return
    const { roundId, idx } = screen.question
    setHinting(true)
    try {
      const question = await client.post<QuestionView>('/v1/rounds/hint', { roundId, idx })
      if (onShow(question)) setScreen({ kind: 'question', question, pending: null, reveal: null })
    } catch (err) {
      await handleError(err, !onShow({ roundId, idx }))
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
      if (!onShow(question)) return follow(reveal)
      setScreen({ kind: 'question', question, pending: reveal.picked, reveal })
      audio.play(reveal.picked === reveal.correctIdx ? 'right' : 'wrong')
    } catch (err) {
      await handleError(err, !onShow(question))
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
        setLevel(res.results.level)
        if (!onShow({ roundId, idx })) {
          if (now.current.saved?.roundId === roundId) setSaved(null)
          setMe(null)
          return void refresh()
        }
        keepResults(res.results)
        enter({ kind: 'results', fresh: true })
        if (res.results.mode !== 'daily') setSaved(null)
        audio.play(res.results.levelUp || res.results.newBadges.length > 0 ? 'reward' : 'finish')
      } else if (onShow({ roundId, idx })) {
        setScreen({ kind: 'question', question: res.question, pending: null, reveal: null })
      } else follow(res.question)
    } catch (err) {
      await handleError(err, !onShow({ roundId, idx }))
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
      await handleError(err, !onShow({ roundId, idx }))
      return null
    }
  }

  async function loadBoard(kind: BoardKind, from: number, group: string | null = null): Promise<BoardView | null> {
    await ready.current // a reload opens the board before this device's ID is checked
    try {
      return await client.post<BoardView>('/v1/board', { kind, from, ...(group && { group }) })
    } catch (err) {
      // Taken out of the group: a new session drops it from the list, and the public board shows.
      if (err instanceof ApiError && err.code === 'group-gone') await startSession(false).catch(() => {})
      return null // the screen says so and offers to try again
    }
  }

  async function loadMissed(): Promise<MissedMovie[] | null> {
    await ready.current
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
        await startSession(false)
        setNetMessage(null)
        open({ kind: 'progress', recovered: true })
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
      if ('player' in res) {
        setPlayer(res.player)
        if (res.player.nickname !== null) named()
      }
      return res
    } catch (err) {
      if (!(err instanceof ApiError)) return 'net.error'
      if (err.code === 'group-gone') await startSession(false).catch(() => {})
      return GROUP_ERRORS[err.code] ?? NAME_ERRORS[err.code] ?? 'net.error'
    }
  }

  /** The invite has done its job; without it in the address, a reload doesn't ask again. */
  function closeInvite(next: Screen) {
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search)
    leaveTo(next)
  }

  /** Go back to a screen from before. An open round may be in the other language. */
  function leaveTo(from: Screen) {
    if (from.kind === 'question') chooseLanguage(from.question.prompt.lang === 'en-US' ? 'en' : 'es')
    open(from, true)
  }

  /** Join or rename. On the results screen, also fetch the place the score just got. */
  async function saveNickname(name: string): Promise<MessageKey | null> {
    let saved: Player
    await ready.current // the welcome screen shows before this device has an ID
    try {
      saved = await client.post<Player>('/v1/nickname', { name })
    } catch (err) {
      return (err instanceof ApiError && NAME_ERRORS[err.code]) || 'net.error'
    }
    const board = results?.board
    // The place comes first, so the name and place appear, and focus moves, in one step.
    const rank = board?.counts && saved.public ? ((await loadBoard(board.kind, 0))?.you?.rank ?? null) : null
    setPlayer(saved)
    if (board) setResults((prev) => prev && (prev.roundId === results.roundId ? { ...prev, board: { ...board, rank } } : prev))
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

  /** Whether this player's groups see their progress (014). */
  async function shareProgress(show: boolean): Promise<boolean> {
    try {
      setPlayer(await client.post<Player>('/v1/progress/share', { show }))
      return true
    } catch (err) {
      await handleError(err)
      return false
    }
  }

  const boards: Screen = { kind: 'board', board: 'daily' }
  let body
  if (screen.kind === 'welcome') {
    body = (
      <WelcomeScreen
        language={language}
        onLanguageChange={chooseLanguage}
        onJoin={async (name) => {
          const at = visit.current
          await ready.current
          if (visit.current !== at) return null // skipped while waiting for the server: don't put them on the boards
          const problem = await saveNickname(name)
          if (!problem && visit.current === at) open({ kind: 'start', joined: true })
          return problem
        }}
        onSkip={() => open({ kind: 'start' })}
        onCode={() => open({ kind: 'more', entering: true })}
      />
    )
  } else if (screen.kind === 'start') {
    body = (
      <StartScreen
        language={language}
        onLanguageChange={chooseLanguage}
        filters={filters}
        onFiltersChange={(choice) => {
          setFilters(choice)
          saveFilters(choice)
        }}
        counts={counts}
        onPlay={(mode) => void play(mode)}
        level={level}
        daily={me?.daily ?? null}
        onDaily={playDaily}
        busy={busy}
        news={news}
        onNewsShown={() => void client.post('/v1/me/announced', { badges: news }).catch(() => {})}
        onNewsDismiss={() => setNews([])}
        joined={screen.joined ? (player?.nickname ?? null) : null}
        sharing={player !== null && player.groups.length > 0 && player.progress === null}
        onSharing={shareProgress}
        saved={saved}
        onContinue={() => void continueRound()}
        asking={asking}
        onDrop={() => asking && void play(asking, true)}
        onKeep={() => setAsking(null)}
      />
    )
  } else if (screen.kind === 'results' && results) {
    body = (
      <ResultsScreen
        language={language}
        results={results}
        fresh={screen.fresh ?? false}
        onPlayAgain={() => {
          if (results.mode !== 'daily') void play(results.mode)
        }}
        onChange={() => open({ kind: 'start' })}
        onProgress={() => open({ kind: 'progress' })}
        player={player}
        onJoin={saveNickname}
        onBoard={() => open({ kind: 'board', board: results.mode === 'survival' ? 'survival' : 'daily' })}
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
        onGroup={(id) => open({ kind: 'group', id })}
        onMember={(group, ref, board) => open({ kind: 'member', group, ref, from: { kind: 'board', board } })}
        onNewGroup={() => open({ kind: 'new-group' })}
        onCode={() => open({ kind: 'invite', code: null, from: screen })}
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
          open({ kind: 'group', id: made.id, made })
        }}
        onClose={() => open(boards)}
      />
    )
  } else if (screen.kind === 'group') {
    body = <GroupScreen key={screen.id} language={language} id={screen.id} initial={screen.made} call={groups} onMember={(ref) => open({ kind: 'member', group: screen.id, ref, from: { kind: 'group', id: screen.id } })} onBack={() => open(boards)} />
  } else if (screen.kind === 'member') {
    const { from } = screen
    body = <MemberScreen key={screen.ref} language={language} group={screen.group} member={screen.ref} call={groups} onBack={() => open(from)} />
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
          closeInvite(boards)
        }}
        onClose={() => closeInvite(from)}
      />
    )
  } else if (screen.kind === 'progress') {
    body = (
      <ProgressScreen
        language={language}
        me={me}
        loadMissed={loadMissed}
        recovered={screen.recovered ?? false}
      />
    )
  } else if (screen.kind === 'more') {
    body = <MoreScreen language={language} sound={sound} recovery={recovery} entering={screen.entering ?? false} hasProgress={me && hasPlayed(me)} player={player} onSharing={shareProgress} />
  } else if (screen.kind === 'question') {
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
      <Menu language={language} current={sectionOf(screen)} onGo={go} />
    </>
  )
}
