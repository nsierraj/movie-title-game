import { useEffect, useRef, useState } from 'preact/hooks'
import type { ReportStatus, RevealView } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t } from '../i18n/index.ts'
import { comboX } from './config.ts'
import { TitleRows } from './TitleRows.tsx'
import { calm } from './useCount.ts'

/** Long enough to see the character react at the top before the page moves on. */
const REACTION_MS = 550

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
  const nextButton = useRef<HTMLButtonElement>(null)
  const [reported, setReported] = useState<'no' | 'sending' | ReportStatus['status']>('no')
  const right = reveal.picked === reveal.correctIdx
  const { titles } = reveal
  const isLast = reveal.roundOver || (reveal.total !== null && reveal.idx === reveal.total - 1)
  const x = comboX(reveal.hud.combo)

  useEffect(() => {
    resultLine.current?.focus({ preventScroll: true })
    // Then the result and the next button come into view, unless the player is already scrolling.
    const timer = setTimeout(show, calm() ? 0 : REACTION_MS)
    const stop = () => clearTimeout(timer)
    const signs = ['wheel', 'touchmove', 'keydown'] as const
    for (const sign of signs) addEventListener(sign, stop, { passive: true })
    return () => {
      stop()
      for (const sign of signs) removeEventListener(sign, stop)
    }
  }, [reveal.roundId, reveal.idx])

  function show() {
    const menu = document.querySelector('.menu')?.getBoundingClientRect().top ?? 0
    const floor = menu > 0 ? menu : innerHeight // at the side on a computer
    const below = nextButton.current!.getBoundingClientRect().bottom + 16 - floor
    const above = resultLine.current!.getBoundingClientRect().top - 16
    // If both don't fit, the result wins.
    if (below > 0) scrollBy({ top: Math.min(below, above), behavior: calm() ? 'auto' : 'smooth' })
  }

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
      {reveal.hinted && right && (
        <p class="muted" data-testid="reveal-hinted">
          {t(language, 'reveal.hinted')}
        </p>
      )}
      {reveal.hud.lives !== null && !right && (
        <p class="life-lost" data-testid="life-lost">
          {format(language, 'reveal.lifeLost', { n: reveal.hud.lives })}
        </p>
      )}

      <TitleRows titles={titles} language={language} className="marquee" />

      <div class="reveal-actions">
        <button class="button" type="button" ref={nextButton} onClick={onNext} data-testid="next">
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
