import { useEffect, useRef } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import type { Choice, Question, SourceType, StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'

type Props = {
  question: Question
  index: number
  total: number
  language: StartLanguage
  /** null while open; the picked choice index once locked. */
  picked: number | null
  onAnswer: (choiceIndex: number) => void
  children?: ComponentChildren
}

function sourceKey(type: SourceType, start: StartLanguage): MessageKey {
  if (type === 'spain' && start === 'es') return 'source.spainBack'
  return `source.${type}`
}

/** "Right answer", "Your pick", then every source label, joined by commas. */
function choiceLabels(choice: Choice, isPick: boolean, language: StartLanguage, start: StartLanguage): string {
  const parts: string[] = []
  if (choice.correct) parts.push(t(language, 'reveal.rightAnswer'))
  if (isPick) parts.push(t(language, 'reveal.yourPick'))
  for (const type of choice.types) parts.push(t(language, sourceKey(type, start)))
  return parts.join(', ')
}

/**
 * contracts/ui-screens.md "Question". Once locked, each choice gains its ✓/✗ mark and its
 * labels in place; the reveal card renders below as children.
 */
export function QuestionScreen({ question, index, total, language, picked, onAnswer, children }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const locked = picked !== null

  useEffect(() => {
    heading.current?.focus()
  }, [question.movieId])

  return (
    <main class="screen" data-testid="question">
      <p class="progress" data-testid="progress">
        {format(language, 'question.progress', { n: index + 1, total })}
      </p>
      <div class="prompt">
        <h1 class="title" lang={question.prompt.lang} tabIndex={-1} ref={heading} data-testid="prompt-title">
          {question.prompt.title}
        </h1>
        <p class="meta" data-testid="prompt-meta">
          {t(language, `genre.${question.prompt.genre}`)}, {question.prompt.year}
        </p>
      </div>
      <p class="question-text" id="question-text">
        {t(language, 'question.prompt')}
      </p>
      <div role="group" aria-labelledby="question-text">
        <ul class="choices">
          {question.choices.map((choice, i) => {
            const isPick = picked === i
            const state = !locked ? '' : choice.correct ? 'is-correct' : isPick ? 'is-wrong-pick' : ''
            return (
              <li key={choice.text}>
                <button
                  type="button"
                  class={`choice ${state}`}
                  data-testid="choice"
                  data-picked={isPick ? 'true' : 'false'}
                  // Correctness is exposed only after the answer locks.
                  data-correct={locked ? String(choice.correct) : undefined}
                  aria-disabled={locked ? 'true' : 'false'}
                  onClick={() => {
                    if (!locked) onAnswer(i)
                  }}
                >
                  {locked && (
                    <span class="mark" aria-hidden="true">
                      {choice.correct ? '✓' : isPick ? '✗' : ''}
                    </span>
                  )}
                  <span class="choice-body">
                    <span class="choice-text" lang={choice.lang} data-testid="choice-text">
                      {choice.text}
                    </span>
                    {locked && (
                      <span class="labels" data-testid="source-labels">
                        {choiceLabels(choice, isPick, language, question.startLanguage)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      {children}
    </main>
  )
}
