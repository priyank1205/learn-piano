import { expect, it } from 'vitest';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { SessionRow } from '../store/types.ts';
import { hoursFor, yearsText } from './hours.ts';
import { setPieces, taughtPiece } from './pieces/index.ts';
import { pieceProgress, sectionPace, WHOLE, type Step } from './progress.ts';
import { dailyPiece, longPlan } from './today.ts';
import type { SavedPiece } from '../store/types.ts';

const DAY = 86_400_000;
const start = new Date(2027, 0, 4, 18).getTime();
const elise = taughtPiece('fur-elise')!;
const minuet = taughtPiece('mutopia-1612')!;

const take = (
  id: string,
  section: string,
  ts: number,
  step: Step = 'beat',
  good = true
): StudyAttempt => ({
  ts,
  key: 'piece/' + id + '/' + section,
  ms: 60000,
  mode: step === 'beat' ? 'timed' : 'guided',
  bpm: step === 'beat' ? 200 : undefined,
  result: good && step === 'beat' ? 'pass' : 'practice',
  piece: { id, section, step, accuracy: 1, pulse: step === 'beat' ? 1 : undefined, good },
});
const twice = (id: string, section: string, ts: number) => [
  take(id, section, ts),
  take(id, section, ts + 1),
];
const row = (studies: StudyAttempt[], led?: string) =>
  ({
    studies,
    daily: led && { coach: { outcome: 'pass', tune: { id: led, title: '' } } },
  }) as unknown as SessionRow;
const stage = { stage: { id: 'fluency' }, next: {} };

it('needs two clean takes, and never asks for music that comes back', () => {
  const once = pieceProgress(elise, [take('fur-elise', 'opening', start)], start + 5);
  expect(once.next.id).toBe('opening');
  const both = pieceProgress(elise, twice('fur-elise', 'opening', start), start + 5);
  expect(both.ready).toBe(1);
  expect(both.next.id).toBe('reply');
  // Every section but the ones that repeat, then all of it.
  const all = elise.sections
    .filter((s) => !s.same)
    .flatMap((s) => twice('fur-elise', s.id, start));
  const parts = pieceProgress(elise, all, start + 5);
  expect(parts.next.id).toBe(WHOLE);
  expect(parts.passed).toBe(false);
  const done = [...all, ...twice('fur-elise', WHOLE, start + 10)];
  expect(pieceProgress(elise, done, start + 20).passed).toBe(true);
});

it('brings a passed piece back after three days', () => {
  const done = twice(minuet.id, WHOLE, start);
  expect(pieceProgress(minuet, done, start + 2 * DAY).overdue).toBeLessThan(0);
  expect(pieceProgress(minuet, done, start + 3 * DAY).overdue).toBe(0);
});

it('lets a piece lead two sessions in three, only in the later stages', () => {
  const led = (n: number) => Array.from({ length: n }, () => row([], minuet.id));
  expect(dailyPiece([], start, { ...stage, stage: { id: 'first' } }, false)).toBe(
    undefined
  );
  expect(dailyPiece([], start, stage, false)?.id).toBe(setPieces.fluency[0]!.id);
  expect(dailyPiece(led(1), start, stage, false)).toBeDefined();
  expect(dailyPiece(led(2), start, stage, false)).toBeUndefined();
  // Something to repair gets every other session.
  expect(dailyPiece(led(1), start, stage, true)).toBeUndefined();
});

it('fills a longer session and carries on with what was begun', () => {
  const third = setPieces.fluency[2]!;
  const begun = row([take(third.id, third.sections[0]!.id, start - DAY, 'treble')]);
  for (const minutes of [20, 35, 50]) {
    const blocks = longPlan([begun], start, 'fluency', minutes);
    expect(blocks.map((b) => b.pick.id)).toContain(third.id);
    expect(new Set(blocks.map((b) => b.pick.id)).size).toBe(blocks.length);
    const sum = blocks.reduce((n, b) => n + b.minutes, 0);
    expect(Math.abs(sum - minutes)).toBeLessThanOrEqual(blocks.length);
  }
});

it('holds back a higher level until every lower-level piece in the stage is ready', () => {
  for (const [stage, pieces] of Object.entries(setPieces)) {
    const level = pieces[0]!.level;
    const lower = pieces.filter((p) => p.level === level);
    const higher = pieces.find((p) => p.level > level);
    if (!higher) continue;
    const rows = lower.map((p) =>
      row([take(p.id, WHOLE, start - 100), take(p.id, WHOLE, start - 20)])
    );
    const turns = longPlan(rows.slice(1), start, stage, 50);
    expect(turns.some((p) => p.pick.id === higher.id)).toBe(false);
    expect(longPlan(rows, start, stage, 50)[0]!.pick.id).toBe(higher.id);
  }
});

it('gives one turn of a longer session to a piece of your own', () => {
  const mine = (practise: boolean): SavedPiece => ({
    id: 'own-1',
    title: 'My song',
    composer: '',
    bars: 32,
    addedAt: start,
    practise,
    lesson: { ...minuet, id: 'own-1', auto: true },
  });
  const ids = (minutes: number, practise = true, rows: SessionRow[] = []) =>
    longPlan(rows, start, 'fluency', minutes, [mine(practise)]).map((b) => b.pick.id);
  expect(ids(35).filter((id) => id === 'own-1')).toHaveLength(1);
  expect(ids(35).some((id) => id !== 'own-1')).toBe(true);
  expect(ids(35, false)).not.toContain('own-1');
  // A short one has a single turn, so the two kinds take it day about.
  expect(ids(13)).toContain('own-1');
  const played = row([take('own-1', minuet.sections[0]!.id, start - DAY)]);
  expect(ids(13, true, [played])).not.toContain('own-1');
});

it('spreads the published hours over ten levels', () => {
  expect(hoursFor([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toBe(1410);
  expect(hoursFor([4, 5, 6, 7, 8, 9, 10])).toBe(1210);
  expect(yearsText(1210, 60, 6)).toBe('about 4 years');
  expect(yearsText(200, 60, 6)).toBe('about 8 months');
});

it('resumes at the next tempo after practising a set piece over several days', () => {
  const attempt = (bpm: number): StudyAttempt => ({
    ...take(elise.id, WHOLE, start),
    mode: 'timed',
    bpm,
    result: 'practice',
  });
  const check = (a: StudyAttempt[]) =>
    sectionPace(100, pieceProgress(elise, a, start + 1).whole).initial;
  expect(check([])).toBe(50);
  expect(check([attempt(50)])).toBe(54);
  expect(check([attempt(50), attempt(70)])).toBe(76);
  expect(check([attempt(70), { ...attempt(76), result: 'retry' }])).toBe(70);
  const bar = attempt(32);
  bar.piece!.bar = 2;
  expect(check([attempt(70), bar])).toBe(76);
});

it('counts each verified set piece take once even after an import', () => {
  const good = take(elise.id, WHOLE, start);
  const attempts: StudyAttempt[] = [
    good,
    { ...good },
    { ...good, ts: start + 1, bpm: 20 },
    { ...good, ts: start + 2, mode: 'guided' },
    { ...good, ts: start + 3, piece: { ...good.piece!, bar: 2 } },
    { ...good, ts: start + 4, piece: { ...good.piece!, pulse: 0.7 } },
  ];
  expect(pieceProgress(elise, attempts, start + 5).whole).toMatchObject({
    clean: 1,
    passed: false,
  });
});
