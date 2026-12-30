import type { StartLanguage } from '../game/types.ts'
import { t } from '../i18n/index.ts'

export type Section = 'play' | 'board' | 'progress' | 'more'

const ICONS: Record<Section, string> = {
  play: 'M3 8.5V6h18v2.5a3.5 3.5 0 0 0 0 7V18H3v-2.5a3.5 3.5 0 0 0 0-7ZM10 9.5l5 2.5-5 2.5Z',
  board: 'M7 4h10v6a5 5 0 0 1-10 0ZM7 6H3.5q0 5 4 5M17 6h3.5q0 5-4 5M12 15v4M8 20h8',
  progress: 'm12 3.5 2.6 5.5 6 .8-4.400 4.200 1.100 6-5.300-2.900L6.700 20l1.100-6-4.400-4.200 6-.8Z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
}

type Props = { language: StartLanguage; current: Section; onGo: (section: Section) => void }

/** On every screen: at the bottom on a phone, at the side on a computer (specs/012-redesign). */
export function Menu({ language, current, onGo }: Props) {
  return (
    <nav class="menu" aria-label={t(language, 'nav.label')} data-testid="menu">
      {(Object.keys(ICONS) as Section[]).map((section) => (
        <button key={section} type="button" aria-current={section === current ? 'page' : undefined} onClick={() => onGo(section)}>
          <svg class={`icon-${section}`} viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d={ICONS[section]} />
          </svg>
          {t(language, `nav.${section}`)}
        </button>
      ))}
    </nav>
  )
}
