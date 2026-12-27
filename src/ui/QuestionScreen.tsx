import { useEffect, useRef } from 'preact/hooks'
import type { Question, StartLanguage } from '../game/types.ts'
import { format, t } from '../i18n/index.ts'
import type { ComponentChildren } from 'preact'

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

/** contracts/ui-screens.md "Question". The reveal card renders below as children. */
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
                aria-disabled={locked ? 'true' : 'false'}
                onClick={() => {
                  if (!locked) onAnswer(i)
                }}
              >
                {locked && (choice.correct || isPick) && (
                  <span class="mark" aria-hidden="true">
                    {choice.correct ? '✓' : '✗'}
                  </span>
                )}
                <span class="choice-text" lang={choice.lang} data-testid="choice-text">
                  {choice.text}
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
