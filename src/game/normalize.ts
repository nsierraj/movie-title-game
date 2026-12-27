/**
 * Normalize a title for comparison (research R4): lowercase, strip accents,
 * turn punctuation (including ¿ ? ¡ !) into spaces, collapse whitespace.
 * Articles are kept.
 */
export function normalize(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
