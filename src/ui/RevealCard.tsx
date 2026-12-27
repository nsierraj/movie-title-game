import { useEffect, useRef, useState } from 'preact/hooks'
import type { Choice, Question, SourceType, StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'

type Props = {
  question: Question
  picked: number
  language: StartLanguage
  isLast: boolean
  onNext: () => void
}

function sourceKey(type: SourceType, start: StartLanguage): MessageKey {
  if (type === 'spain' && start === 'es') return 'source.spainBack'
  return `source.${type}`
}

function choiceLabels(choice: Choice, isPick: boolean, language: StartLanguage, start: StartLanguage): string {
  const parts: string[] = []
  if (choice.correct) parts.push(t(language, 'reveal.rightAnswer'))
  if (isPick) parts.push(t(language, 'reveal.yourPick'))
  for (const type of choice.types) parts.push(t(language, sourceKey(type, start)))
  return parts.join(', ')
}

/** contracts/ui-screens.md "Reveal card", plus Report this title (FR-021). */
export function RevealCard({ question, picked, language, isLast, onNext }: Props) {
  const resultLine = useRef<HTMLParagraphElement>(null)
  const [status, setStatus] = useState('')
  const right = question.choices[picked]?.correct === true
  const { titles } = question.movie
  const start = question.startLanguage

  useEffect(() => {
    resultLine.current?.focus()
  }, [question.movieId])

  async function report() {
    const text = format(language, 'reveal.reportText', {
      title: titles.mexico,
      id: question.movieId,
      start: t(language, `language.${start}`),
    })
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text })
        return
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setStatus(t(language, 'reveal.reportCopied'))
    } catch {
      setStatus(text)
    }
  }

  return (
    <section class="reveal" data-testid="reveal" aria-labelledby="result-line">
      <p
        id="result-line"
        class={`result-line ${right ? 'right' : 'wrong'}`}
        tabIndex={-1}
        ref={resultLine}
        aria-live="polite"
        data-testid="result-line"
      >
        {t(language, right ? 'reveal.correct' : 'reveal.wrong')}
      </p>

      <dl class="marquee">
        <div class="marquee-row">
          <dt>{t(language, 'reveal.original')}</dt>
          <dd class="title" lang="en-US" data-testid="title-original">
            {titles.original}
          </dd>
        </div>
        <div class="marquee-row mexico">
          <dt>{t(language, 'reveal.mexico')}</dt>
          <dd class="title" lang="es-MX" data-testid="title-mexico">
            {titles.mexico}
          </dd>
        </div>
        <div class="marquee-row">
          <dt>{t(language, 'reveal.spain')}</dt>
          {titles.spain === null ? (
            <dd class="note" data-testid="title-spain">
              {t(language, 'reveal.spainKeptOriginal')}
            </dd>
          ) : (
            <dd class="title" lang="es-ES" data-testid="title-spain">
              {titles.spain}
            </dd>
          )}
        </div>
      </dl>

      <ul class="reveal-choices">
        {question.choices.map((choice, i) => {
          const isPick = i === picked
          const state = choice.correct ? 'is-correct' : isPick ? 'is-wrong-pick' : ''
          return (
            <li
              key={choice.text}
              class={`reveal-choice ${state}`}
              data-testid="reveal-choice"
              data-correct={choice.correct ? 'true' : 'false'}
            >
              <span class="mark" aria-hidden="true">
                {choice.correct ? '✓' : isPick ? '✗' : ''}
              </span>
              <span>
                <span class="text" lang={choice.lang}>
                  {choice.text}
                </span>
                <span class="labels" data-testid="source-labels">
                  {choiceLabels(choice, isPick, language, start)}
                </span>
              </span>
            </li>
          )
        })}
      </ul>

      <div class="reveal-actions">
        <button class="button" type="button" onClick={onNext} data-testid="next">
          {t(language, isLast ? 'reveal.seeResults' : 'reveal.next')}
        </button>
        <button class="text-button" type="button" onClick={report} data-testid="report">
          {t(language, 'reveal.report')}
        </button>
        <p class="status" role="status" data-testid="report-status">
          {status}
        </p>
      </div>
    </section>
  )
}
