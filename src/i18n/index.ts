import type { LangTag, StartLanguage } from '../game/types.ts'
import { en, type MessageKey } from './en.ts'
import { es } from './es.ts'

export type { MessageKey }
export const messages: Record<StartLanguage, Record<MessageKey, string>> = { en, es }

/** The raw string for a key in the given interface language. */
export function t(lang: StartLanguage, key: MessageKey): string {
  return messages[lang][key]
}

/** Fill `{name}` placeholders. Unknown placeholders are left as-is. */
export function format(
  lang: StartLanguage,
  key: MessageKey,
  params: Record<string, string | number>,
): string {
  return t(lang, key).replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  )
}

/** The language of a first visit: English if it's the device's first language, Spanish for any other. */
export function deviceLanguage(tags: readonly string[] = []): StartLanguage {
  return /^en(-|$)/i.test(tags[0] ?? '') ? 'en' : 'es'
}

/** Interface language → BCP 47 tag (American English / Mexican Spanish only). */
export function langTag(lang: StartLanguage): LangTag {
  return lang === 'en' ? 'en-US' : 'es-MX'
}
