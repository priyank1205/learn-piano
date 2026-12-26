import { expect, it } from 'vitest';
import { pitch } from '../curriculum/patterns.ts';
import { pretty } from '../theory/music.ts';
import { studies } from './course.ts';
import { contrast, keys, model, tempo, type Passage, type Take } from './music.ts';
import { exact } from './performanceCheck.ts';
import { assignment, briefs, evaluateCreation } from './briefs.ts';

function play(p: Passage, notes: number[], timed = false): Take {
  return {
    timed,
    screen: !timed,
    notes: notes.map((pitch, i) => ({
      pitch,
      at: (p.starts[i]! * 60) / tempo,
      duration: 0.22,
    })),
  };
}

// Construct an answer relative to the current key, then break one of the
// requested intervals. Both must be distinguishable from the printed part.
function attempts(id: string, p: Passage) {
  const answer = [...p.target];
  const last = answer.length - 1;
  const goal = p.target[last]!;
  let wrong: number[];
  switch (id) {
    case 'singer':
      answer[last - 1] = goal + (p.transfer ? -2 : 2);
      wrong = answer.with(last - 1, goal + 3);
      break;
    case 'cue':
      answer[0] = answer[1] = goal - 3;
      answer[2] = goal - 1;
      wrong = answer.with(2, goal - 2);
      break;
    case 'colour':
      answer[1] = answer[2] = answer[3]! + 1;
      wrong = answer.with(2, answer[2]! + 1);
      break;
    case 'reduction':
      for (let i = 1; i <= 2; i++) {
        const bass = p.voices[0]!;
        answer[i] = answer[i - 1]! - Math.sign(bass[i]! - bass[i - 1]!);
      }
      wrong = answer.map((_, i) => (i === last ? goal : goal - 1));
      break;
    case 'ground':
      answer.forEach((_, i) => {
        answer[i] = goal + Math.abs((i % 4) - 2);
      });
      wrong = answer.with(1, answer[0]!);
      break;
    case 'bass':
      answer[1] = goal + 1;
      answer[last - 1] = goal - 1;
      wrong = answer.with(last - 1, goal + 1);
      break;
    case 'mirror':
      answer[0] = goal;
      answer[1] = answer[last - 1] = goal + 2;
      wrong = answer.with(last - 1, goal + 1);
      break;
    case 'return':
      answer[0] = answer[last - 1] = goal - 5;
      answer[1] = goal;
      answer[3] = goal - 7;
      answer[4] = goal - 2;
      wrong = answer.with(4, goal - 1);
      break;
    default:
      throw new Error(id);
  }
  return { answer, wrong };
}

it('pairs every study once in its own chapter', () => {
  expect(new Set(briefs.map((b) => b.id)).size).toBe(8);
  expect(briefs.flatMap((b) => b.studies).sort()).toEqual(
    studies.map((s) => s.id).sort()
  );
  for (const b of briefs) {
    for (const id of b.studies) {
      expect(Math.floor(studies.findIndex((s) => s.id === id) / 4)).toBe(b.chapter);
    }
  }
});

function checkScore(p: Passage) {
  const n = p.chords.length;
  expect(p.target).toEqual(p.voices[p.voice]);
  expect(p.names).toEqual(p.lines[p.voice]!.map(pretty));
  expect(p.lines.map((line) => line.map(pitch))).toEqual(p.voices);
  expect(
    p.voices.every((v) => v.length === n && v.every((k) => k >= 36 && k <= 96))
  ).toBe(true);
  expect(p.beats.length).toBe(n);
  expect(p.starts).toEqual(
    p.beats.map((_, i) => p.beats.slice(0, i).reduce((a, b) => a + b, 0))
  );
  expect(p.length).toBe(p.beats.reduce((a, b) => a + b));
  expect(model(p, 'bed').map((n) => n.pitch)).toEqual(
    p.starts.flatMap((_, i) => p.voices.filter((_, j) => j !== p.voice).map((v) => v[i]))
  );
}

it.each(briefs)('$title is playable as written in both settings in every key', (b) => {
  for (const transfer of [false, true])
    for (const key of keys.keys()) {
      const { source, reading, adapted, writing, options, answer, analyse, explanation } =
        assignment(b, key, transfer);
      expect(source.study.id).toBe(b.studies[Number(transfer)]);
      expect(analyse).toBe(source.question);
      expect(new Set(options).size).toBe(3);
      expect(options[answer]).toBe(source.options[source.answer]);
      expect(explanation).toBeTruthy();
      [source, reading, adapted, writing].forEach(checkScore);
      expect(adapted.target).not.toEqual(reading.target);
      expect(exact(adapted, play(adapted, adapted.target)).ok).toBe(true);
      const take = (style: 'short' | 'sing') => ({
        screen: false,
        notes: model(reading, style).filter((n) => n.gain === 0.89),
      });
      expect(contrast(reading, take('short'), take('sing')).distinct).toBe(true);
      const [bass, middle, top] = source.voices;
      switch (b.id) {
        case 'singer':
          expect(adapted.voices).toEqual(
            source.voices.map((v) => v.map((k) => k + (transfer ? 2 : -2)))
          );
          expect(adapted.tonic).toBe(source.tonic + (transfer ? 2 : -2));
          expect(adapted.home).toBe(adapted.tonic % 12);
          expect(writing).toEqual(adapted);
          break;
        case 'cue':
          expect(adapted.target).toEqual([...top!.slice(0, 2), ...middle!.slice(2)]);
          expect(adapted.voices[1]).toEqual([...middle!.slice(0, 2), ...top!.slice(2)]);
          break;
        case 'colour': {
          const i = transfer ? 1 : 2;
          expect(adapted.target).toEqual(
            middle!.with(i, middle![i]! + (transfer ? -1 : 1))
          );
          expect(adapted.chords[i]).toBe(transfer ? 'ii7' : 'IV');
          break;
        }
        case 'reduction':
          expect(adapted.target).toEqual([bass![1], bass![2], bass![transfer ? 3 : 4]]);
          expect(adapted.length).toBe(3);
          break;
        case 'ground':
          expect(adapted.voices).toEqual([bass, top, middle!.map((n) => n + 12)]);
          break;
        case 'bass':
          expect(adapted.voices.slice(1)).toEqual(source.voices.slice(1));
          expect(adapted.target).toEqual(
            bass!.with(-2, transfer ? bass![1]! : bass!.at(-1)! + 1)
          );
          expect(writing.voice).toBe(0);
          break;
        case 'mirror':
          expect(adapted.voices).toEqual(source.voices.map((v) => v.toReversed()));
          expect(adapted.chords).toEqual(source.chords.toReversed());
          break;
        case 'return':
          expect(adapted.target).toEqual(
            top!.map((k, i) => (i >= 3 && i <= 5 ? k + 12 : k))
          );
          expect(adapted.starts).toEqual(source.starts);
          break;
      }
    }
});

it.each(briefs)(
  '$title distinguishes creative work from copying, missed changes and near misses',
  (b) => {
    for (const transfer of [false, true])
      for (const key of keys.keys()) {
        const { writing: p } = assignment(b, key, transfer);
        const { answer, wrong } = attempts(b.id, p);
        const check = (take: Take) => evaluateCreation(b, key, transfer, take);
        expect(answer.every((n) => n >= 36 && n <= 96)).toBe(true);
        for (const timed of [false, true]) {
          expect(check(play(p, answer, timed)).ok).toBe(true);
          for (const rejected of [
            p.target,
            p.target.map((n) => n + 12),
            answer.map(() => answer[0]!),
            wrong,
          ]) {
            const result = check(play(p, rejected, timed));
            expect(result.ok).toBe(false);
            expect(result.text.length).toBeGreaterThan(15);
          }
          const missing = play(p, answer, timed);
          missing.notes.splice(1, 1);
          expect(check(missing).ok).toBe(false);

          const fill = play(p, answer, timed);
          fill.notes.splice(1, 0, { pitch: answer[0]! + 1, at: 0.35, duration: 0.1 });
          expect(check(fill).ok).toBe(timed);
          const copied = play(p, p.target, timed);
          copied.notes.splice(1, 0, fill.notes[1]!);
          expect(check(copied).ok).toBe(false);
        }
      }
  }
);

it('rejects malformed, overlapping attacks and unreliable live takes', () => {
  const b = briefs[0]!;
  const { writing: p } = assignment(b, 0, false);
  const { answer } = attempts(b.id, p);
  const good = play(p, answer);
  const bad: unknown[] = [
    null,
    {},
    { notes: null },
    { ...good, timed: 'false' },
    { ...play(p, answer, true), unreliable: true },
  ];
  for (const patch of [
    { pitch: NaN },
    { pitch: 55.25 },
    { pitch: 109 },
    { at: good.notes[0]!.at },
    { duration: 0 },
    { duration: Infinity },
  ]) {
    bad.push({ ...good, notes: good.notes.with(1, { ...good.notes[1]!, ...patch }) });
  }
  for (const take of bad)
    expect(evaluateCreation(b, 0, false, take as Take).ok).toBe(false);
});
