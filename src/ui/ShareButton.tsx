import { useEffect, useRef, useState } from 'preact/hooks'
import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'
import { shareText, type SharedResult } from './share.ts'

type Props = { language: StartLanguage; result: SharedResult }

/** The device's share sheet, else a copy, else the text to copy by hand (contracts/ui-screens.md "Share"). */
export function ShareButton({ language, result }: Props) {
  const [outcome, setOutcome] = useState<'copied' | 'manual' | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  // The page's own address, without ?seed or anything else after it.
  const text = shareText(language, result, new URL(import.meta.env.BASE_URL, location.origin).href)

  useEffect(() => {
    if (outcome !== 'manual') return
    box.current?.focus()
    box.current?.select()
  }, [outcome])

  async function share() {
    setOutcome(null)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text })
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return // the player closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setOutcome('copied')
    } catch {
      setOutcome('manual')
    }
  }

  return (
    <div class="share">
      <button class="button" type="button" onClick={share}>
        {t(language, 'share.button')}
      </button>
      {/* Always in the page, so the message is announced when it appears. */}
      <p class="share-status" role="status">
        {outcome === 'copied' && t(language, 'share.copied')}
      </p>
      {outcome === 'manual' && (
        <label class="share-manual">
          {t(language, 'share.manual')}
          <textarea ref={box} readOnly rows={5} value={text} />
        </label>
      )}
    </div>
  )
}
