/**
 * Rough token-count estimates for mixed Arabic and English text.
 *
 * These are character-ratio estimates, not a real tokenizer: they exist so a
 * prompt budget can be planned before a request is sent. Arabic tokenizes much
 * worse than English in current BPE vocabularies, which is why it gets its own
 * ratio instead of the usual four-characters-per-token rule.
 */

export const CHARS_PER_TOKEN = {
  arabic: 2.2,
  latin: 4,
  digit: 2.5,
  other: 3,
} as const;

export interface TokenEstimate {
  tokens: number;
  approximate: true;
  characters: number;
  breakdown: { arabic: number; latin: number; digits: number; other: number; spaces: number };
  charsPerToken: number;
  method: string;
}

const ARABIC = /[\u0600-\u06FF\u0750-\u077F]/;
const LATIN = /[A-Za-z\u00C0-\u024F]/;
const DIGIT = /[0-9\u0660-\u0669\u06F0-\u06F9]/;

/** Estimate how many tokens text will cost, split by script. */
export function estimateTokens(text: string): TokenEstimate {
  const source = String(text);
  let arabic = 0;
  let latin = 0;
  let digits = 0;
  let spaces = 0;
  let other = 0;

  for (const ch of source) {
    if (ch === " " || ch === "\n" || ch === "\t") spaces++;
    else if (ARABIC.test(ch)) arabic++;
    else if (LATIN.test(ch)) latin++;
    else if (DIGIT.test(ch)) digits++;
    else other++;
  }

  const tokens =
    arabic / CHARS_PER_TOKEN.arabic +
    latin / CHARS_PER_TOKEN.latin +
    digits / CHARS_PER_TOKEN.digit +
    other / CHARS_PER_TOKEN.other +
    spaces / 4;
  const rounded = source.trim() === "" ? 0 : Math.max(1, Math.ceil(tokens));

  return {
    tokens: rounded,
    approximate: true,
    characters: source.length,
    breakdown: { arabic, latin, digits, other, spaces },
    charsPerToken: rounded === 0 ? 0 : Math.round((source.length / rounded) * 100) / 100,
    method: `character-ratio estimate (Arabic ${CHARS_PER_TOKEN.arabic}, Latin ${CHARS_PER_TOKEN.latin}, digits ${CHARS_PER_TOKEN.digit}, other ${CHARS_PER_TOKEN.other} characters per token); not a real tokenizer`,
  };
}
