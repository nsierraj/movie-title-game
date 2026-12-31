import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'

type Props = { language: StartLanguage; ask: boolean; onChoose: (show: boolean) => void }

/** Once, for players whose group began before it could see their progress (specs/014-group-progress). */
export function SharingNotice({ language, ask, onChoose }: Props) {
  return (
    <section class={ask ? 'news' : 'news-empty'} data-testid="sharing-notice">
      {/* Always in the page, so a notice that arrives after the session call is announced. */}
      <div role="status">
        {ask && (
          <>
            <p>
              <strong>{t(language, 'sharing.title')}</strong>
            </p>
            <p>{t(language, 'sharing.notice')}</p>
          </>
        )}
      </div>
      {ask && (
        <div class="form-actions">
          <button class="button" type="button" onClick={() => onChoose(true)}>
            {t(language, 'sharing.ok')}
          </button>
          <button class="button quiet" type="button" onClick={() => onChoose(false)}>
            {t(language, 'sharing.hide')}
          </button>
        </div>
      )}
    </section>
  )
}
