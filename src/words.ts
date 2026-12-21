/**
 * Small numbers, spelled out.
 *
 * The learner-facing screens state counts as words rather than as figures.
 * That is not decoration: a figure reads as a score, and a score invites
 * comparison against yesterday's score. "Four evenings this week" is the same
 * fact with none of that attached, and it is the register the whole of the
 * learner's half of the app is written in.
 *
 * Above a hundred, words stop helping and the figure comes back. The workshop
 * screens never call this at all - a MIDI timestamp is a number.
 */

const ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];

const TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
];

/** `four`, `twenty-one`, `216`. Negative and fractional inputs come back as figures. */
export function words(n: number): string {
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0 || n > 999) return String(n);
  if (n < 20) return ONES[n]!;
  if (n < 100) {
    const unit = n % 10;
    return unit === 0
      ? TENS[Math.floor(n / 10)]!
      : `${TENS[Math.floor(n / 10)]}-${ONES[unit]}`;
  }
  const hundreds = `${ONES[Math.floor(n / 100)]} hundred`;
  const rest = n % 100;
  return rest === 0 ? hundreds : `${hundreds} and ${words(rest)}`;
}

/** Sentence-leading form: `Four evenings`. */
export function Words(n: number): string {
  const w = words(n);
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** `one evening` / `four evenings`, without repeating the noun at every call site. */
export function count(n: number, singular: string, plural = `${singular}s`): string {
  return `${words(n)} ${n === 1 ? singular : plural}`;
}
