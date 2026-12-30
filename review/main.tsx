// The catalog review page (specs/009-review-tool). Its server is scripts/review.ts.
import { render } from 'preact'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { catalogProblems, movieIssues } from '../src/catalog/review.ts'
import { toPlayable } from '../src/catalog/release-check.ts'
import { GENRE_KEYS } from '../src/catalog/schema.ts'
import { buildChoiceOptions } from '../src/game/choices.ts'
import { buildQuestion } from '../src/game/deal.ts'
import { normalize } from '../src/game/normalize.ts'
import { createRng } from '../src/game/random.ts'
import { DIFFICULTIES, SOURCE_TYPES, type GameConfig, type MovieRecord, type StartLanguage, type Status } from '../src/game/types.ts'
import { en } from '../src/i18n/en.ts'
import { es } from '../src/i18n/es.ts'
import { toForm, toRecord, type Form } from './form.ts'
import { changesSince, explain, explainProblem, sameMovie, STATUS_NAMES, TYPE_NAMES } from './words.ts'

type Catalog = { version: string; records: MovieRecord[]; config: GameConfig; base: MovieRecord[] | null }
type Tab = Status | 'all'

const keys = { en: Object.keys(en), es: Object.keys(es) }
const RATINGS = ['G', 'PG', 'PG-13', 'R', 'NR'] as const
const TABS: [Tab, string][] = [['draft', 'Drafts'], ['approved', 'In the game'], ['dropped', 'Rejected'], ['all', 'All']]
const LEAVE = 'This movie has changes you haven’t saved. Leave them?'

function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('draft')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [stale, setStale] = useState(false)
  /** The open movie has changes that aren't saved. */
  const dirty = useRef(false)

  function accept(reply: Catalog | { problem: string }) {
    if ('problem' in reply) setProblem(reply.problem)
    else {
      setProblem(null)
      setCatalog(reply)
    }
  }

  async function load() {
    try {
      const reply = (await (await fetch('/api/catalog')).json()) as Catalog | { problem: string }
      accept(reply)
      setStale(false)
      return 'problem' in reply ? null : reply
    } catch {
      setProblem('The review tool has stopped. Run npm run review again and reload this page.')
      return null
    }
  }

  useEffect(() => {
    void load().then((c) => {
      if (c && !c.records.some((r) => r.status === 'draft')) setTab('all')
    })
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault()
    }
    addEventListener('beforeunload', onLeave)
    return () => removeEventListener('beforeunload', onLeave)
  }, [])

  if (problem) {
    return (
      <main class="problem">
        <h1>The catalog can’t be opened</h1>
        <p role="alert">{problem}</p>
        <button type="button" onClick={() => void load()}>Try again</button>
      </main>
    )
  }
  if (!catalog) return <main class="problem"><p>Loading…</p></main>

  const { records, config, base } = catalog
  const open = records.find((r) => r.id === openId)
  const wanted = normalize(search)
  const shown = records.filter(
    (r) => (tab === 'all' || r.status === tab) && [r.titles.original, r.titles.mexico, r.titles.spain ?? ''].some((t) => normalize(t).includes(wanted)),
  )
  const problems = catalogProblems(records, config, keys)
  const broken = records.filter((r) => r.status === 'approved' && movieIssues(r, config, keys).some((i) => i.level === 'error'))
  const changes = base && changesSince(base, records)

  function show(id: string | null) {
    if (dirty.current && !confirm(LEAVE)) return
    dirty.current = false
    setNote('')
    setOpenId(id)
  }

  /** Save one movie. Returns true once it's in the file. */
  async function save(record: MovieRecord, did: string): Promise<boolean> {
    const was = new Set(problems)
    const worse = catalogProblems(records.map((r) => (r.id === record.id ? record : r)), config, keys).filter((p) => !was.has(p))
    if (worse.length > 0 && !confirm(`After this, the catalog can’t be released until another movie takes its place:\n\n${worse.map(explainProblem).join('\n')}\n\nGo on?`)) return false
    let res: Response
    try {
      res = await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version: catalog!.version, record }) })
    } catch {
      setNote('Not saved. The review tool has stopped: run npm run review again.')
      return false
    }
    const reply = await res.json()
    if (res.status === 409) {
      setStale(true)
      setNote('Not saved. The movie file changed outside this page.')
      return false
    }
    if (!res.ok) {
      setNote(`Not saved. ${(reply.issues ?? [reply.error]).join(' ')}`)
      return false
    }
    dirty.current = false
    accept(reply)
    setNote(`${record.titles.original}: ${did}.`)
    return true
  }

  async function decide(record: MovieRecord, did: string) {
    const was = open!
    if (!(await save(record, did))) return
    // A decided draft gives way to the next one.
    if (was.status !== 'draft' || record.status === 'draft') return
    const drafts = records.filter((r) => r.status === 'draft')
    const at = drafts.findIndex((r) => r.id === was.id)
    setOpenId((drafts[at + 1] ?? drafts.find((r) => r.id !== was.id))?.id ?? null)
  }

  return (
    <div class="page">
      <nav aria-label="Movies">
        <h1>Catalog review</h1>
        <section class={problems.length || broken.length ? 'state is-blocked' : 'state'} data-testid="state">
          <p><strong>{problems.length || broken.length ? '✗ Can’t be released yet' : '✓ Ready to be released'}</strong></p>
          <ul>
            {DIFFICULTIES.map((d) => (
              <li key={d}>
                {d}: {records.filter((r) => r.status === 'approved' && r.difficulty === d).length} of at least {config.release.minPerDifficulty[d]}
              </li>
            ))}
            {problems.filter((p) => !/^(easy|medium|hard):/.test(p)).map((p) => <li key={p}>{explainProblem(p)}</li>)}
            {broken.map((r) => <li key={r.id}>{r.titles.original} has a problem.</li>)}
          </ul>
          {changes && (
            <details data-testid="changes">
              <summary>Changed since the last release: {changes.length}</summary>
              <ul>
                {changes.map((c) => (
                  <li key={c.id}>
                    <button type="button" class="link" onClick={() => show(c.id)}>{records.find((r) => r.id === c.id)!.titles.original}</button>: {c.what}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
        <label>
          Search by any title
          <input type="search" value={search} onInput={(e) => setSearch(e.currentTarget.value)} />
        </label>
        <div class="tabs" role="group" aria-label="Show">
          {TABS.map(([value, name]) => (
            <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}>
              {name} ({value === 'all' ? records.length : records.filter((r) => r.status === value).length})
            </button>
          ))}
        </div>
        <ul class="list" data-testid="list">
          {shown.map((r) => (
            <li key={r.id}>
              <button type="button" aria-current={r.id === openId ? 'true' : undefined} onClick={() => show(r.id)}>
                <strong>{r.titles.original}</strong> <span lang="es-MX">{r.titles.mexico}</span>
                <small>{r.year}, {r.difficulty}{tab === 'all' && `, ${STATUS_NAMES[r.status].toLowerCase()}`}</small>
              </button>
            </li>
          ))}
          {shown.length === 0 && <li class="empty">{tab === 'draft' && !search ? 'No drafts to review.' : 'No movies match.'}</li>}
        </ul>
      </nav>
      <main>
        <p role="status" class="note" data-testid="note">{note}</p>
        {stale && <button type="button" onClick={() => { dirty.current = false; setNote(''); void load() }}>Load the file again (drops unsaved changes)</button>}
        {open ? (
          <Movie key={`${open.id} ${catalog.version}`} saved={open} config={config} onDirty={(d) => (dirty.current = d)} onSave={decide} />
        ) : (
          <p class="empty">Choose a movie from the list.</p>
        )}
      </main>
    </div>
  )
}

type MovieProps = { saved: MovieRecord; config: GameConfig; onDirty: (dirty: boolean) => void; onSave: (record: MovieRecord, did: string) => Promise<void> }

function Movie({ saved, config, onDirty, onSave }: MovieProps) {
  const [form, setForm] = useState<Form>(() => toForm(saved))
  const [busy, setBusy] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const record = useMemo(() => toRecord(form), [form])
  const issues = useMemo(() => movieIssues(record, config, keys), [record])
  const errors = issues.filter((i) => i.level === 'error')
  const badFormat = errors.some((i) => i.code === 'RC-01')
  const dirty = !sameMovie(record, saved)

  useEffect(() => heading.current?.focus(), [])
  useEffect(() => onDirty(dirty), [dirty])

  const set = (change: Partial<Form>) => setForm((f) => ({ ...f, ...change }))
  const text = (label: string, key: 'original' | 'mexico' | 'spain' | 'year' | 'tmdbId', hint?: string, lang?: string) => (
    <label>
      {label}{hint && <small>{hint}</small>}
      <input value={form[key]} lang={lang} onInput={(e) => set({ [key]: e.currentTarget.value })} />
    </label>
  )
  const area = (label: string, key: 'alsoEs' | 'alsoEn' | 'notes', hint?: string) => (
    <label>
      {label}{hint && <small>{hint}</small>}
      <textarea rows={key === 'notes' ? 3 : 2} value={form[key]} onInput={(e) => set({ [key]: e.currentTarget.value })} />
    </label>
  )
  const choose = <K extends 'genre' | 'rating' | 'difficulty'>(label: string, key: K, options: readonly Form[K][]) => (
    <label>
      {label}
      <select value={form[key]} onChange={(e) => set({ [key]: e.currentTarget.value } as Partial<Form>)}>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  )
  const wrong = (key: 'startEn' | 'startEs', title: string) => (
    <fieldset>
      <legend>{title}</legend>
      {SOURCE_TYPES.map((type) => (
        <label key={type}>
          {TYPE_NAMES[type]}
          <input value={form[key][type]} onInput={(e) => set({ [key]: { ...form[key], [type]: e.currentTarget.value } })} />
        </label>
      ))}
    </fieldset>
  )

  async function act(status: Status, did: string) {
    if (busy) return
    setBusy(true)
    // A movie must be removable at once, even with half-finished changes in the form.
    await onSave({ ...(badFormat ? saved : record), status }, did)
    setBusy(false)
  }
  const button = (label: string, status: Status, did: string, off = false, main = false) => (
    <button type="button" class={main ? 'main' : undefined} disabled={off || busy} onClick={() => void act(status, did)}>{label}</button>
  )

  return (
    <article>
      <h2 tabIndex={-1} ref={heading}>{saved.titles.original} <span lang="es-MX">{saved.titles.mexico}</span></h2>
      <p class="meta">{STATUS_NAMES[saved.status]}. ID: {saved.id}</p>

      {/* Stays in view while the fields below are edited. */}
      <div class="bar">
        <div class="actions">
          {saved.status === 'draft' && button(dirty ? 'Save and approve' : 'Approve', 'approved', 'approved', errors.length > 0, true)}
          {saved.status === 'draft' && button('Reject', 'dropped', 'rejected')}
          {dirty && button('Save changes', saved.status, 'changes saved', saved.status === 'approved' ? errors.length > 0 : badFormat, saved.status !== 'draft')}
          {saved.status === 'approved' && button('Remove from the game', 'dropped', 'removed from the game')}
          {saved.status !== 'draft' && button('Back to draft', 'draft', 'back to draft')}
          {dirty && <span data-testid="dirty">Changes not saved</span>}
        </div>
        <section class="issues" aria-live="polite" data-testid="issues">
          {errors.length === 0 ? <p>✓ Passes every check.</p> : <p><strong>✗ {errors.length === 1 ? 'One problem to fix' : `${errors.length} problems to fix`}</strong></p>}
          <ul>
            {errors.map((i) => <li key={i.code + i.start + i.message}>{explain(i)}</li>)}
            {issues.filter((i) => i.level === 'warning').map((i) => <li key={i.code + i.start + i.message}>Worth a look, but not a problem. {explain(i)}</li>)}
          </ul>
        </section>
      </div>

      <div class="questions">
        <Question record={record} start="en" config={config} usable={!badFormat} />
        <Question record={record} start="es" config={config} usable={!badFormat} />
      </div>

      <fieldset>
        <legend>Sources</legend>
        {form.sources.map((s, i) => {
          const change = (part: Partial<typeof s>) => set({ sources: form.sources.map((x, j) => (j === i ? { ...x, ...part } : x)) })
          return (
            <div class="source" key={i}>
              <label>Name {i + 1}<input value={s.label} onInput={(e) => change({ label: e.currentTarget.value })} /></label>
              <label>Address {i + 1}<input type="url" value={s.url} onInput={(e) => change({ url: e.currentTarget.value })} /></label>
              {/^https:\/\/\S+$/.test(s.url) && <a href={s.url} target="_blank" rel="noreferrer">Open source {i + 1}</a>}
              <button type="button" onClick={() => set({ sources: form.sources.filter((_, j) => j !== i) })}>Remove source {i + 1}</button>
            </div>
          )
        })}
        <button type="button" onClick={() => set({ sources: [...form.sources, { label: '', url: '' }] })}>Add a source</button>
      </fieldset>

      <fieldset>
        <legend>Titles</legend>
        {text('Original', 'original', undefined, 'en-US')}
        {text('Mexico', 'mexico', undefined, 'es-MX')}
        {text('Spain', 'spain', 'Empty when Spain kept the original', 'es-ES')}
        {area('Other right titles in Spanish', 'alsoEs', 'One per line. Never shown as wrong choices')}
        {area('Other right titles in English', 'alsoEn', 'One per line. Never shown as wrong choices')}
      </fieldset>
      <div class="pair">
        {wrong('startEn', 'Wrong choices, starting in English')}
        {wrong('startEs', 'Wrong choices, starting in Spanish')}
      </div>
      <fieldset class="checks">
        <legend>Always show these wrong choices (up to 3)</legend>
        {SOURCE_TYPES.map((type) => (
          <label key={type}>
            <input
              type="checkbox"
              checked={form.pinned.includes(type)}
              disabled={form.pinned.length >= 3 && !form.pinned.includes(type)}
              onChange={(e) => set({ pinned: e.currentTarget.checked ? [...form.pinned, type] : form.pinned.filter((t) => t !== type) })}
            />
            {TYPE_NAMES[type]}
          </label>
        ))}
      </fieldset>
      <fieldset class="facts">
        <legend>Details</legend>
        {text('Year', 'year')}
        {choose('Genre', 'genre', GENRE_KEYS)}
        {choose('US rating', 'rating', RATINGS)}
        {choose('Difficulty', 'difficulty', DIFFICULTIES)}
        {text('TMDB ID', 'tmdbId', 'Optional')}
      </fieldset>
      {area('Notes', 'notes')}
    </article>
  )
}

/** The question a player would get. The game picks three wrong choices, so another deal may differ. */
function Question({ record, start, config, usable }: { record: MovieRecord; start: StartLanguage; config: GameConfig; usable: boolean }) {
  const [seed, setSeed] = useState(1)
  const title = start === 'en' ? 'Starting in English' : 'Starting in Spanish'
  if (!usable) return <section class="question"><h3>{title}</h3><p>Fix the problems above to see the question.</p></section>
  const movie = toPlayable(record)
  const q = buildQuestion(movie, start, config, createRng(seed))
  const left = buildChoiceOptions(movie, start, config).options.filter((o) => !q.choices.some((c) => c.text === o.text))
  const text = start === 'en' ? en : es
  return (
    <section class="question" data-testid={`question-${start}`}>
      <h3>{title}</h3>
      <p class="prompt" lang={q.prompt.lang}>{q.prompt.title}</p>
      <p class="meta" lang={start === 'en' ? 'en-US' : 'es-MX'}>{text[`genre.${q.prompt.genre}`]}, {q.prompt.year}. {text['question.prompt']}</p>
      <ol>
        {q.choices.map((c) => (
          <li key={c.text} class={c.correct ? 'is-right' : undefined}>
            <span lang={c.lang}>{c.text}</span> <small>{c.correct ? '✓ Right answer' : c.types.map((t) => TYPE_NAMES[t]).join(', ')}</small>
          </li>
        ))}
      </ol>
      {left.length > 0 && (
        <p class="meta">
          Sometimes shown instead: {left.map((o) => o.text).join(', ')}.{' '}
          <button type="button" class="link" onClick={() => setSeed(seed + 1)}>Deal again</button>
        </p>
      )}
    </section>
  )
}

render(<App />, document.getElementById('app')!)
