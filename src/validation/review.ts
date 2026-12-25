import { reviewPack } from '../exam/pack.ts';
import type { Check, Target } from './plan.ts';

const grade = { ready: 'Secure', work: 'Needs work', unsure: 'Can’t tell' };
export const questions = [
  {
    id: 'role',
    title: 'I’m listening as a…',
    choices: { teacher: 'Piano teacher', pianist: 'Pianist' },
  },
  { id: 'a', title: 'Take A · notes and pulse', choices: grade },
  { id: 'b', title: 'Take B · notes and pulse', choices: grade },
  {
    id: 'better',
    title: 'Which sounded more secure?',
    choices: { a: 'A', b: 'B', same: 'About the same', unsure: 'Can’t tell' },
  },
] as const;
export type Verdict = {
  pair: string;
  role: 'teacher' | 'pianist';
  a: keyof typeof grade;
  b: keyof typeof grade;
  better: 'a' | 'b' | 'same' | 'unsure';
  next: string;
};
export const listenFor =
  'Listen for accurate notes, a steady pulse and any lost bars. Choose “Secure” if the player can move on. Use “Can’t tell” when unsure. Playback doesn’t capture tone or movement.';
export function parseVerdict(input: unknown, pair: string): Verdict | undefined {
  if (!input || typeof input !== 'object') return;
  const values = input as Verdict;
  if (
    values.pair !== pair ||
    typeof values.next !== 'string' ||
    values.next.length > 300 ||
    !values.next.trim() ||
    !questions.every(
      ({ id, choices }) =>
        typeof values[id] === 'string' && Object.hasOwn(choices, values[id])
    )
  )
    return;
  const { role, a, b, better, next } = values;
  return { pair, role, a, b, better, next: next.trim() };
}
export function decodeReview(code: string, pair: string) {
  if (!code.startsWith('AB1.') || code.length > 4096) return;
  try {
    const json = new TextDecoder().decode(
      Uint8Array.from(atob(code.slice(4)), (c) => c.charCodeAt(0))
    );
    return parseVerdict(JSON.parse(json), pair);
  } catch {
    return;
  }
}
export function unblind(v: Verdict, reverse: boolean) {
  const { a, b, role, better } = v;
  return {
    role,
    first: reverse ? b : a,
    last: reverse ? a : b,
    preference:
      better === 'same' || better === 'unsure'
        ? better
        : better === (reverse ? 'a' : 'b')
          ? 'later'
          : 'first',
  } as const;
}
export function blindPair(first: Check, last: Check) {
  return last.reverse ? ([last, first] as const) : ([first, last] as const);
}
export function blindPack(
  target: Target,
  first: Check,
  last: Check,
  score: readonly string[] = []
) {
  const data = blindPair(first, last).map((c, i) => ({
    id: i ? 'b' : 'a',
    ts: 0,
    title: i ? 'Take B' : 'Take A',
    detail: target.work.title + ' · ' + target.bars + ' · ' + target.bpm + ' bpm',
    notes: c.measured!.take.notes,
  }));
  return reviewPack(data, 0, { pair: last.id, questions, listenFor, score });
}
export function download(contents: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
