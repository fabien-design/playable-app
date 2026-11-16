// Strips personal data from a search sentence before it leaves the phone (CLAUDE.md: never send
// personal data to the AI). Best effort and conservative: it must never break a normal search.

/** Longest sentence sent to the AI; the search bar uses the same limit. */
export const MAX_SENTENCE_LENGTH = 200;

const EMAIL = /\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g;
// US numbers: 617-555-0142, (617) 555 0142, +1 617.555.0142, 555-0142.
const PHONE = /(\+?1[\s.-]?)?(\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b|\b\d{3}[.-]\d{4}\b/g;
// "12 Elm St", "1200 Commonwealth Avenue". "court" and "square" are left out: "1 tennis court" is a search.
const STREET_TYPES = "st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|way|ter|terrace|pkwy|parkway|hwy|highway";
const ADDRESS = new RegExp(`\\b\\d{1,5}\\s+(?:[a-z]+\\s+){1,3}(?:${STREET_TYPES})\\b\\.?`, "gi");
// "my name is Maya Lopez", "I'm John" (a capitalized word right after, so "I'm looking" stays).
const NAME_INTRO = /\b([Mm]y name is|I am|I'm|I’m|[Tt]his is)\s+([A-Z][a-z]+)(\s+[A-Z][a-z]+)?/g;

export function redactPersonalData(
  sentence: string,
  opts: { keepAddresses?: boolean } = {},
): { text: string; redacted: boolean } {
  const text = sentence
    .replace(EMAIL, "[email]")
    .replace(PHONE, "[phone]")
    .replace(ADDRESS, (m) => (opts.keepAddresses ? m : "[address]"))
    .replace(NAME_INTRO, (_m, intro: string) => `${intro} [name]`);
  return { text, redacted: text !== sentence };
}

/** What is actually sent: whitespace collapsed, capped, personal data removed. */
export function prepareForAi(sentence: string): { text: string; redacted: boolean; truncated: boolean } {
  const clean = sentence.trim().replace(/\s+/g, " ");
  const truncated = clean.length > MAX_SENTENCE_LENGTH;
  const capped = truncated ? clean.slice(0, MAX_SENTENCE_LENGTH).trimEnd() : clean;
  const { text, redacted } = redactPersonalData(capped);
  return { text, redacted, truncated };
}
