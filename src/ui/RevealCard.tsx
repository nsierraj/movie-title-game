import { useEffect, useRef, useState } from 'preact/hooks'
import type { Question, StartLanguage } from '../game/types.ts'
import { format, t } from '../i18n/index.ts'

type Props = {
  question: Question
  picked: number
  language: StartLanguage
  isLast: boolean
  onNext: () => void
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
