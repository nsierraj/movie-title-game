import { useEffect, useRef, useState } from 'preact/hooks'
import type { ReportStatus, RevealView } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t } from '../i18n/index.ts'
import { comboX } from './config.ts'

type Props = {
  reveal: RevealView
  language: StartLanguage
  onNext: () => void
  /** Send the report. Null means it was refused, so the button works again. */
  onReport: () => Promise<ReportStatus['status'] | null>
}

/** contracts/ui-screens.md "Reveal card". */
export function RevealCard({ reveal, language, onNext, onReport }: Props) {
  const resultLine = useRef<HTMLParagraphElement>(null)
  const [reported, setReported] = useState<'no' | 'sending' | ReportStatus['status']>('no')
  const right = reveal.picked === reveal.correctIdx
  const { titles } = reveal
  const isLast = reveal.roundOver || (reveal.total !== null && reveal.idx === reveal.total - 1)
  const x = comboX(reveal.hud.combo)

  useEffect(() => {
    resultLine.current?.focus()
  }, [reveal.roundId, reveal.idx])

  async function report() {
    if (reported !== 'no') return
    setReported('sending')
    const status = await onReport()
    setReported(status ?? 'no')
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
        <button class="text-button" type="button" onClick={report} aria-disabled={reported === 'no' ? 'false' : 'true'} data-testid="report">
          {t(language, 'reveal.report')}
        </button>
        <p class="status" role="status" data-testid="report-status">
          {reported === 'recorded' && t(language, 'reveal.reportSent')}
          {reported === 'already-reported' && t(language, 'reveal.reportAlready')}
        </p>
      </div>
    </section>
  )
}
