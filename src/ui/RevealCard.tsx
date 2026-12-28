import { useEffect, useRef, useState } from 'preact/hooks'
import type { RevealView } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t } from '../i18n/index.ts'
import { comboX } from './config.ts'

type Props = {
  reveal: RevealView
  language: StartLanguage
  onNext: () => void
}

/** contracts/ui-screens.md "Reveal card". The step 1 share-based report stays until T068. */
export function RevealCard({ reveal, language, onNext }: Props) {
  const resultLine = useRef<HTMLParagraphElement>(null)
  const [status, setStatus] = useState('')
  const right = reveal.picked === reveal.correctIdx
  const { titles } = reveal
  const start: StartLanguage = reveal.prompt.lang === 'en-US' ? 'en' : 'es'
  const isLast = reveal.roundOver || (reveal.total !== null && reveal.idx === reveal.total - 1)
  const x = comboX(reveal.hud.combo)

  useEffect(() => {
    resultLine.current?.focus()
  }, [reveal.roundId, reveal.idx])

  async function report() {
    const text = format(language, 'reveal.reportText', {
      title: titles.mexico,
      id: reveal.movieId,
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
      <p class="points-line" data-testid="reveal-points">
        {reveal.points > 0 ? format(language, 'reveal.points', { n: reveal.points }) : t(language, 'reveal.noPoints')}
        {x > 1 && (
          <span class="combo" data-testid="reveal-combo">
            {' '}
            {format(language, 'hud.combo', { x })}
          </span>
        )}
      </p>
      {reveal.hud.lives !== null && !right && (
        <p class="life-lost" data-testid="life-lost">
          {format(language, 'reveal.lifeLost', { n: reveal.hud.lives })}
        </p>
      )}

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
