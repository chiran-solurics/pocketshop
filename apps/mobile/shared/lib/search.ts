// Text for search only, never for display or saving. Sinhala conjuncts (as in Sri, yansaya,
// rakaransaya) are written with a zero-width joiner that some keyboards and CSV files
// leave out, so zero-width characters (U+200B to U+200D, U+FEFF) are dropped. Spaces are
// collapsed and case ignored.
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
