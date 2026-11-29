import { normalizeForSearch } from './search';

// "\u0DC1\u0DCA\u200D\u0DBB\u0DD3" is ශ + ් + zero-width joiner + ර + ී.
const SRI_WITH_JOINER = '\u0DC1\u0DCA\u200D\u0DBB\u0DD3';
const SRI_WITHOUT_JOINER = '\u0DC1\u0DCA\u0DBB\u0DD3';

describe('normalizeForSearch', () => {
  it('treats a Sinhala conjunct the same with or without the zero-width joiner', () => {
    expect(normalizeForSearch(SRI_WITH_JOINER)).toBe(normalizeForSearch(SRI_WITHOUT_JOINER));
  });

  it('drops zero-width spaces and byte order marks', () => {
    expect(normalizeForSearch('\uFEFFTea\u200B dust')).toBe('tea dust');
  });

  it('ignores case and collapses spaces', () => {
    expect(normalizeForSearch('  Anchor   400G ')).toBe('anchor 400g');
  });
});
