import type { MissedMovie } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'

/** A movie's three titles, each in its own language. */
export function TitleRows({ titles, language, className }: { titles: MissedMovie['titles']; language: StartLanguage; className: string }) {
  return (
    <dl class={className}>
      <div class="title-row">
        <dt>{t(language, 'reveal.original')}</dt>
        <dd class="title" lang="en-US" data-testid="title-original">
          {titles.original}
        </dd>
      </div>
      <div class="title-row mexico">
        <dt>{t(language, 'reveal.mexico')}</dt>
        <dd class="title" lang="es-MX" data-testid="title-mexico">
          {titles.mexico}
        </dd>
      </div>
      <div class="title-row">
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
  )
}
