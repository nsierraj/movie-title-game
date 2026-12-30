import { useEffect, useRef } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import type { QuestionView, RevealChoice, RevealView } from '../api/types.ts'
import type { SourceType, StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { config } from './config.ts'
import { Palomitas } from './Palomitas.tsx'
import { SoundButton, type SoundSetting } from './SoundButton.tsx'
import { StatusBar } from './StatusBar.tsx'

type Props = {
  language: StartLanguage
  question: QuestionView
  /** Set once the server has locked the answer. */
  reveal: RevealView | null
  /** The choice sent and not yet confirmed, while waiting for the reveal. */
  pending: number | null
  onAnswer: (choiceIndex: number) => void
  /** A hint was asked for and hasn't arrived. */
  hinting: boolean
  onHint: () => void
  sound: SoundSetting
  children?: ComponentChildren
}

function sourceKey(type: SourceType, start: StartLanguage): MessageKey {
  if (type === 'spain' && start === 'es') return 'source.spainBack'
  return `source.${type}`
}

/** "Right answer", "Your pick", then every source label, joined by commas. */
function choiceLabels(choice: RevealChoice, isPick: boolean, language: StartLanguage, start: StartLanguage): string {
  const parts: string[] = []
  if (choice.correct) parts.push(t(language, 'reveal.rightAnswer'))
  if (isPick) parts.push(t(language, 'reveal.yourPick'))
  for (const type of choice.types) parts.push(t(language, sourceKey(type, start)))
  return parts.join(', ')
}

/**
 * contracts/ui-screens.md "Question screen". Before the lock the choices are bare texts sharing one
 * language tag. Once locked, each gains its real tag, its ✓/✗ mark and its labels in place.
 */
export function QuestionScreen({ language, question, reveal, pending, onAnswer, hinting, onHint, sound, children }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const locked = reveal !== null
  const hintLine = useRef<HTMLParagraphElement>(null)
  /** True from the tap until the titles are out: then the line that replaces the button takes the focus. */
  const asked = useRef(false)
  const disabled = locked || pending !== null || hinting
  const hinted = question.removed.length > 0
  const start: StartLanguage = question.prompt.lang === 'en-US' ? 'en' : 'es'
  const hud = reveal ? reveal.hud : question.hud

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    scrollTo(0, 0) // the last answer's result was further down
    asked.current = false
  }, [question.roundId, question.idx])

  useEffect(() => {
    if (hinted && asked.current) hintLine.current?.focus()
    asked.current = false
  }, [hinted])

  return (
    <main class="screen" data-testid="question">
      <SoundButton language={language} sound={sound} />
      <StatusBar language={language} idx={question.idx} total={question.total} hud={hud} answered={locked} />
      <div class="prompt with-palomitas">
        <Palomitas mood={!reveal ? 'ask' : reveal.picked === reveal.correctIdx ? 'right' : 'wrong'} />
        <div>
          <h1 class={question.prompt.title.length > 28 ? 'title is-long' : 'title'} lang={question.prompt.lang} tabIndex={-1} ref={heading} data-testid="prompt-title">
            {question.prompt.title}
          </h1>
          <p class="meta" data-testid="prompt-meta">
            {t(language, `genre.${question.prompt.genre}` as MessageKey)}, {question.prompt.year}
          </p>
        </div>
      </div>
      <p class="question-text" id="question-text">
        {t(language, 'question.prompt')}
      </p>
      <div role="group" aria-labelledby="question-text" aria-busy={pending !== null && !locked ? 'true' : 'false'}>
        <ul class="choices">
          {question.choices.map((text, i) => {
            const shown = reveal?.choices[i]
            const isPick = reveal ? reveal.picked === i : pending === i
            const out = !shown && question.removed.includes(i)
            const state = out ? 'is-removed' : !shown ? (isPick ? 'is-pending' : '') : shown.correct ? 'is-correct' : isPick ? 'is-wrong-pick' : ''
            return (
              <li key={`${i}-${text}`}>
                <button
                  type="button"
                  class={`choice ${state}`}
                  data-testid="choice"
                  data-picked={isPick ? 'true' : 'false'}
                  // Correctness is exposed only after the answer locks.
                  data-correct={shown ? String(shown.correct) : undefined}
                  aria-disabled={disabled || out ? 'true' : 'false'}
                  onClick={() => {
                    if (!disabled && !out) onAnswer(i)
                  }}
                >
                  {shown && (
                    <span class="mark" aria-hidden="true">
                      {shown.correct ? '✓' : isPick ? '✗' : ''}
                    </span>
                  )}
                  <span class="choice-body">
                    <span class="choice-text" lang={shown ? shown.lang : question.choicesLang} data-testid="choice-text">
                      {shown ? shown.text : text}
                    </span>
                    {out && <span class="labels">{t(language, 'hint.removed')}</span>}
                    {shown && (
                      <span class="labels" data-testid="source-labels">
                        {choiceLabels(shown, isPick, language, start)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      {!locked && question.hintsLeft !== null && (
        <div class="hint" data-testid="hint">
          {hinted ? (
            <p tabIndex={-1} ref={hintLine} data-testid="hint-used">
              {format(language, 'hint.used', { n: question.removed.length })}
            </p>
          ) : question.hintsLeft === 0 ? (
            <p>{t(language, 'hint.none')}</p>
          ) : (
            <>
              <button
                class="text-button"
                type="button"
                aria-describedby="hint-note"
                aria-disabled={disabled ? 'true' : 'false'}
                onClick={() => {
                  if (disabled) return
                  asked.current = true
                  onHint()
                }}
              >
                {format(language, 'hint.use', { n: question.hintsLeft })}
              </button>
              <p id="hint-note">{format(language, 'hint.note', { n: config.hints.remove })}</p>
            </>
          )}
        </div>
      )}
      {children}
    </main>
  )
}
