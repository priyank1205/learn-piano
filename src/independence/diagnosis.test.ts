import { expect, it } from 'vitest';
import {
  diagnose,
  diagnosisHistory,
  diagnosisPlan,
  type DiagnosisEntry,
  type DiagnosisEvent,
} from './diagnosis.ts';

const locate = {
  type: 'locate',
  spot: 'Bar 21, beat 2',
  symptom: 'I rush the turn',
  issue: 'timing',
} as const;
const predict = {
  type: 'predict',
  cause: 'I search for the last key',
  experiment: 'Tap the rhythm on one key',
  expected: 'The last beat should be steady',
} as const;
const observe = {
  type: 'observe',
  result: 'supports',
  heard: 'On one key the pulse held',
} as const;
const repair = {
  type: 'repair',
  change: 'Play slowly from the turn into the landing',
  criterion: 'Two steady landings from two different starts',
} as const;
const rejoin = {
  type: 'rejoin',
  result: 'held',
  heard: 'The pulse stayed even from the previous phrase too',
} as const;
function replay(...steps: DiagnosisEvent[]) {
  return steps.reduce<DiagnosisEntry[]>(
    (entries, event, i) => diagnose(entries, event, i + 1),
    []
  );
}

it('saves each independent decision and exposes a criterion for a later check only after the repair plan', () => {
  const entries: DiagnosisEntry[] = [];
  const sequence = [locate, predict, observe, repair, rejoin];
  let log = entries;
  for (const event of sequence) {
    const plan = diagnosisPlan(log);
    expect(plan.title).toBeTruthy();
    expect(plan.cue).toBeTruthy();
    expect(plan.step).toBe(event.type);
    expect(plan.done).toBe(false);
    expect(plan.criterion).toBe(event === rejoin ? repair.criterion : '');
    log = diagnose(log, event, log.length + 1);
  }
  expect(entries).toEqual([]);
  expect(diagnosisPlan(JSON.parse(JSON.stringify(log)))).toMatchObject({
    done: true,
    spot: locate.spot,
    criterion: repair.criterion,
  });
  expect(() => diagnose(log, rejoin, 6)).toThrow();
  const history = diagnosisHistory(log);
  expect(history.map((x) => x.ts)).toEqual([1, 2, 3, 4, 5]);
  expect(history[1]?.cue).toContain(predict.expected);
  expect(history[3]?.cue).toContain(repair.criterion);
  expect(history[4]?.note).toEqual(rejoin.heard);
});

it('asks for a better test after an ambiguous comparison and a different cause after contradictory evidence', () => {
  const uncertain = replay(locate, predict, { ...observe, result: 'unclear' });
  expect(diagnosisPlan(uncertain).step).toBe('predict');
  expect(() =>
    diagnose(uncertain, { ...predict, experiment: 'Tap THE rhythm on one key!' }, 4)
  ).toThrow();
  const clearer = diagnose(
    uncertain,
    { ...predict, experiment: 'Repeat on two adjacent keys' },
    4
  );
  expect(diagnosisPlan(clearer).step).toBe('observe');
  const contradicted = diagnose(clearer, { ...observe, result: 'different' }, 5);
  expect(() => diagnose(contradicted, repair, 6)).toThrow();
  expect(() => diagnose(contradicted, predict, 6)).toThrow();
  expect(
    diagnosisPlan(
      diagnose(contradicted, { ...predict, cause: 'I lose the subdivision' }, 6)
    ).step
  ).toBe('observe');
});

it('keeps a failed join in the record and separates a changed repair from a changed explanation', () => {
  const failed = replay(locate, predict, observe, repair, {
    ...rejoin,
    result: 'fragile',
  });
  expect(diagnosisPlan(failed)).toMatchObject({
    step: 'repair',
    done: false,
    retry: true,
  });
  expect(() => diagnose(failed, repair, 6)).toThrow();
  const next = {
    ...repair,
    change: 'Use a silent landing first',
    criterion: 'Two clean joins with the bass in time',
  };
  const again = diagnose(failed, next, 6);
  const held = diagnose(again, rejoin, 7);
  expect(diagnosisPlan(held)).toMatchObject({ done: true, criterion: next.criterion });
  expect(diagnosisHistory(held)).toHaveLength(7);
  const other = diagnose(again, { ...rejoin, result: 'different' }, 7);
  expect(diagnosisPlan(other)).toMatchObject({
    step: 'predict',
    done: false,
    retry: true,
  });
  expect(() => diagnose(other, predict, 8)).toThrow();
});

it('blocks skipping evidence, stale or invalid actions and empty or copied notes', () => {
  const invalid = (steps: DiagnosisEvent[], event: DiagnosisEvent, now = 10) =>
    expect(() => diagnose(replay(...steps), event, now)).toThrow();
  invalid([], observe);
  invalid([], { ...locate, symptom: '   ' });
  invalid([], { ...locate, issue: 'unknown' } as unknown as DiagnosisEvent);
  invalid([locate], predict, 0);
  invalid([locate], predict, NaN);
  invalid([locate], { ...predict, expected: '...' });
  invalid([locate], { ...predict, cause: locate.symptom });
  invalid([locate, predict], {
    ...observe,
    result: 'constructor',
  } as unknown as DiagnosisEvent);
  invalid([locate, predict, observe], { ...repair, criterion: repair.change });
  invalid([locate, predict, observe, repair], { ...rejoin, heard: 'a'.repeat(361) });
});
