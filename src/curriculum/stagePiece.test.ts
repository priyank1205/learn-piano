import { expect, it } from 'vitest';
import { wholePart } from '../book/progress.ts';
import { tunesFor } from '../book/tunes.ts';
import { coachedPlan } from '../daily/coach.ts';
import { familiar } from '../exam/draw.ts';
import { decodeMessage } from '../midi.ts';
import { barOf, notesFeedback, timedFeedback } from '../reading/check.ts';
import { arrangement, type Score } from '../reading/music.ts';
import { isCourse } from '../song/course/plan.ts';
import { captureTimed, performanceOf } from '../portfolio/capture.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { passage, timedScore } from '../song/course/music.ts';
import { SongFlow } from '../song/flow.ts';
import { finale, score, barOf as songBar } from '../song/score.ts';
import { DEFAULT_SETTINGS, type SessionRow } from '../store/types.ts';
import { earlierStages, journey, type StudyAttempt } from './progress.ts';
import {
  checkSpeed,
  piecePlan,
  stageAttempt,
  stageProgress,
  stageSongs,
} from './stagePiece.ts';
import { loadStageScore, stagePage } from './stageScore.ts';
import { studyKey, syllabus } from './syllabus.ts';

const now = new Date(2026, 11, 23, 12).getTime();
const start = 5000;
function row(studies: StudyAttempt[], song?: SessionRow['song']) {
  return { id: 'one', startTs: now - 60000, endTs: now, studies, song } as SessionRow;
}
function message(ts: number, pitch: number, down: boolean, seq: number) {
  return decodeMessage([down ? 0x90 : 0x80, pitch, 90], ts, {
    portId: 'test',
    seq,
    now: () => ts,
  })!;
}
// Model note attacks and releases from the same staff the player sees.
function play(s: Score, bpm: number, skip?: number) {
  const at = (beat: number) => start + (beat * 60000) / bpm;
  const events = s.sounds
    .filter((n) => Math.floor(n.at / s.page.meter) !== skip)
    .flatMap((n) => [
      { ts: at(n.at), pitch: n.pitch, down: true },
      { ts: at(n.at + n.duration) - 5, pitch: n.pitch, down: false },
    ])
    .sort((a, b) => a.ts - b.ts)
    .map(({ ts, pitch, down }, seq) => message(ts, pitch, down, seq));
  return timedFeedback(s, bpm, start, events, DEFAULT_SETTINGS);
}

function prepared(index: number) {
  const stage = syllabus[index]!;
  const base = { ts: now - 50000, ms: 4000, result: 'pass' as const };
  const studies: StudyAttempt[] = stage.lessons.flatMap((l) =>
    l.studies.map((_, i) => ({
      ...base,
      mode: 'independent' as const,
      key: studyKey(l, i),
    }))
  );
  for (const t of tunesFor(stage.id))
    studies.push({
      ...base,
      key: 'tune/' + t.id,
      mode: 'timed',
      bpm: t.bpm,
      tune: { id: t.id, part: wholePart(t), accuracy: 1, pulse: 1 },
    });
  return {
    settings: { ...DEFAULT_SETTINGS, firstRunAt: now - 60000, path: { start: stage.id } },
    studies,
  };
}

it.each(stageSongs)(
  'teaches %s inside Practise and advances only after the complete independent score',
  async (id) => {
    const index = stageSongs.indexOf(id);
    const { settings, studies } = prepared(index);
    const plan = piecePlan(id);
    await loadStageScore(plan);
    const rows = [row(studies)];
    const active = () => journey(settings, rows, now).active;
    expect(active().check?.plan.id).toBe(id);
    expect(coachedPlan(settings, [], rows, now).tune?.stagePiece).toBe(id);
    expect(coachedPlan(settings, [], rows, now, 3).tune).toBeUndefined();
    let ts = now - 1000;
    for (const step of plan.parts) {
      const next = stageProgress(id, rows, now).next;
      expect(next).toEqual(step);
      const s = arrangement(stagePage(plan, next), next.part);
      expect(s.steps.length, JSON.stringify(next)).toBeGreaterThan(0);
      expect(s.sounds.every((n) => n.pitch >= 36 && n.pitch <= 96)).toBe(true);
      const bpm = checkSpeed(plan, next);
      const f = step.kind === 'pulse' ? play(s, bpm) : notesFeedback(s, new Set());
      const a = stageAttempt(plan, next, f, undefined, bpm, 1000, ts++);
      expect(a.result).toBe('practice');
      studies.push(a);
    }
    expect(familiar(rows, {}).has(id)).toBe(true);
    expect(active().check?.next).toEqual(plan.check);
    const s = arrangement(stagePage(plan, plan.check), plan.check.part);
    const original = isCourse(id)
      ? passage(id, plan.check, 'together', true).steps
      : score(id === 'first-snow' ? 0 : finale, id);
    const grid = (steps: { at: number; keys: number[] }[]) =>
      steps.map((t) => [t.at, t.keys.toSorted((a, b) => a - b)]);
    expect(grid(s.steps)).toEqual(grid(original));
    const f = play(s, plan.target);
    expect(f).toMatchObject({ accuracy: 1, pulse: 1 });
    const check = (bpm: number) =>
      stageAttempt(plan, plan.check, f, undefined, bpm, 30000, ts++);
    const slow = check(plan.target - 1);
    expect(slow.result).toBe('practice');
    studies.push(slow, { ...check(plan.target), mode: 'guided' });
    expect(active().check?.count).toBe(0);
    for (let n = 0; n < plan.takes; n++) {
      expect(active().number).toBe(index);
      const a = check(plan.target);
      expect(a.result).toBe('pass');
      studies.push(a, { ...a });
      expect(stageProgress(id, rows, now).count).toBe(n + 1);
    }
    expect(active().number).toBe(index + 1);
  }
);

it('finds a skipped bar even when the rest of a long score would pass, then returns to the check', async () => {
  const plan = piecePlan('arabesque');
  await loadStageScore(plan);
  const s = arrangement(stagePage(plan, plan.check));
  const f = play(s, plan.target, 1);
  expect(f.accuracy).toBeGreaterThan(plan.accuracy);
  expect(f.skippedBar).toBe(true);
  const bar = 1 + barOf(s, f.trouble!);
  expect(bar).toBe(2);
  const miss = stageAttempt(plan, plan.check, f, bar, plan.target, 2000, now - 3);
  const a = [miss];
  const progress = () => stageProgress(plan.id, [row(a)], now);
  expect(progress().next).toMatchObject({ kind: 'repair', from: 2, to: 2 });
  const repair = progress().next;
  const fixed = notesFeedback(
    arrangement(stagePage(plan, repair), repair.part),
    new Set()
  );
  a.push(stageAttempt(plan, repair, fixed, undefined, 0, 1000, now - 1));
  expect(progress()).toMatchObject({ count: 0, next: plan.check });
});

it.each(['ode-to-joy', 'minuet-in-g'] as const)(
  'archives a half-played %s without passing it',
  (id) => {
    const bpm = piecePlan(id).target;
    function recorded(half: boolean, guides = false) {
      const flow = new SongFlow(finale, bpm, false, id);
      flow.start(start);
      flow.guides = guides;
      const used = new Set<number>(),
        bars = new Set<number>();
      for (const [i, s] of flow.steps.entries()) {
        if (!bars.has(songBar(s))) used.add(i);
        bars.add(songBar(s));
      }
      for (let i = 0; used.size < flow.steps.length / 2; i++) used.add(i);
      let seq = 0;
      for (const [i, s] of flow.steps.entries()) {
        if (half && !used.has(i)) continue;
        for (const down of [true, false])
          for (const pitch of s.keys) {
            const ts =
              start + ((s.at - flow.steps[0]!.at) * 60000) / bpm + (down ? 0 : 120);
            flow.key({ pitch, ts, down, event: message(ts, pitch, down, seq++) });
          }
      }
      flow.finishTimed();
      expect(flow.result).toBe('performance');
      expect(flow.performance!.correct).toBe(!half);
      return row([], { id, bpm, completed: [], performance: flow.performance });
    }
    expect(stageProgress(id, [recorded(true)], now).passed).toBe(false);
    expect(stageProgress(id, [recorded(false, true)], now).passed).toBe(false);
    expect(stageProgress(id, [recorded(false)], now).passed).toBe(true);
  }
);

it('carries forward only previously finished stages, without inventing any new passes', () => {
  const { studies, settings } = prepared(0);
  const song = { id: 'first-snow' as const, completed: [0], bpm: 55 };
  expect(earlierStages([row(studies.slice(1), song)], now)).toEqual([]);
  const rows = [row(studies, song)];
  expect(journey(settings, rows, now).active.number).toBe(0);
  const carried = earlierStages(rows, now);
  expect(carried).toEqual([settings.path.start]);
  const map = journey({ path: { carried } }, rows, now);
  expect(map.active.number).toBe(1);
  expect(map.stages[0]!.pieces[0]).toMatchObject({
    carried: true,
    check: { passed: false },
  });
});

it('recognises two distinct independent Songs performances and leaves guided runs for practice', () => {
  const id = 'mutopia-76';
  const plan = piecePlan(id);
  const music = passage(id, plan.check, 'together', true);
  const bpm = plan.target;
  const events = music.steps
    .flatMap((s) =>
      s.keys.flatMap((pitch) =>
        [true, false].map((down) => ({
          ts: start + (s.at * 60000) / bpm + (down ? 0 : 80),
          pitch,
          down,
        }))
      )
    )
    .sort((a, b) => a.ts - b.ts)
    .map(({ ts, pitch, down }, seq) => message(ts, pitch, down, seq));
  const spec = timedScore(id, music, bpm, start, 60);
  const grade = gradeSequence(events, spec);
  const run = captureTimed(
    music.steps,
    events,
    grade.perEvent,
    start,
    start + (music.beats * 60000) / bpm,
    bpm
  )!;
  const selection = {
    song: id,
    full: true,
    compact: true,
    part: 'together',
    from: 1,
    to: plan.bars,
  } as const;
  const recording = performanceOf(selection, run.take, run.trace, bpm, 'midi', now - 1);
  const recordings = [{ ...recording, take: { ...run.take, assisted: true } }];
  const rows = [
    row([], {
      id,
      completed: [],
      bpm,
      course: { completed: ['run'], last: 'run', compact: true },
      recordings,
    }),
  ];
  const progress = () => stageProgress(id, rows, now);
  expect(progress().count).toBe(0);
  recordings.push(recording, recording);
  expect(progress().count).toBe(1);
  recordings.push({ ...recording, id: 'next', ts: now });
  expect(progress().passed).toBe(true);
});

it('leaves a skipped piece open and rotates another skill in after two completed turns', () => {
  const { settings, studies } = prepared(0);
  const rows = [row(studies)];
  const plan = () => coachedPlan(settings, [], rows, now);
  const tune = plan().tune!;
  const visit = (outcome?: 'practice') => {
    const ts = now - 50000 + rows.length;
    rows.push({
      ...row([]),
      id: String(ts),
      startTs: ts,
      daily: {
        focus: '',
        phrases: 1,
        activeMs: 1000,
        takeaway: '',
        next: '',
        coach: { attempts: outcome ? 1 : 0, tune, outcome },
      },
    });
  };
  visit();
  visit('practice');
  expect(plan().tune?.stagePiece).toBe('first-snow');
  visit('practice');
  expect(plan().tune).toBeUndefined();
  expect(plan().pick?.track).toBeDefined();
  expect(journey(settings, rows, now).active.check?.count).toBe(0);
});
