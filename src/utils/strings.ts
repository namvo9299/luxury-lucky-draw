/**
 * Normalize text for search and dedupe: trim, collapse whitespace, strip
 * diacritics (NFD + remove combining marks, đ/Đ → d), lowercase.
 */
export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}
