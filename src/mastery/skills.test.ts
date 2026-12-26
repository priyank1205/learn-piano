import { expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings, type SessionRow } from '../store/types.ts';
import { journey, type StudyAttempt } from '../curriculum/progress.ts';
import {
  courses,
  entryFor,
  startIndex,
  floors,
  type Course,
} from '../curriculum/entry.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { coachedPlan } from '../daily/coach.ts';
import { freshRun } from '../first/profile.ts';
import { lessons as patterns } from '../technique/course.ts';
import { lessons as sounds } from '../musicality/course.ts';
import { lessons as ideas } from '../improv/lessons.ts';
import { setupFor } from '../improv/score.ts';
import { topics } from '../theory/course.ts';
import { levels } from '../reading/levels.ts';
import { lessons as ear } from '../ear/lessons.ts';
import { examPlan, papers } from '../exam/plan.ts';
import { remember } from '../song/skills/progress.ts';
import {
  skillPlans,
  skillProfile,
  workingIndex,
  stageMastery,
  skillNeed,
  placementAdvice,
  transferNeed,
  suggestedCheck,
} from './skills.ts';

const now = new Date(2026, 7, 10, 12).getTime(),
  day = 86400000;
const base: Settings = { ...DEFAULT_SETTINGS, firstRunAt: now - day };
const choose = (key: Course, stage: number): Settings => ({
  ...base,
  path: {
    start: 'patterns',
    placements: { [key]: { stage: syllabus[stage]!.id, at: now - 100, via: 'choice' } },
  },
});
function row(studies: StudyAttempt[]): SessionRow {
  return {
    id: 'skills',
    startTs: now - day,
    endTs: now,
    durationMin: 1,
    plannedBudgetMin: null,
    mode: 'free',
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    reps: 0,
    correct: 0,
    rollingAccuracy: 0,
    studies,
  };
}
function played(data: Partial<StudyAttempt>): StudyAttempt {
  return {
    key: 'exercise',
    mode: 'independent',
    result: 'pass',
    ms: 500,
    ts: now,
    ...data,
  };
}
function profiles(rows: SessionRow[] = [], settings = base, stage = 0) {
  return skillProfile(settings, skillPlans(settings, rows, now), stage, now);
}
const read = (phrase: string, index = 0, extra: Partial<StudyAttempt> = {}) =>
  played({ reading: { id: levels[index]!.id, phrase, seed: 1, accuracy: 1 }, ...extra });
const take = { notes: [], spanMs: 100, assisted: false, corrections: 0 };

it.each(courses)(
  'places %s independently across all nine stages without passes',
  (key) => {
    syllabus.forEach((_, stage) => {
      const s = choose(key, stage);
      const plans = skillPlans(s, [], now);
      const all = skillProfile(s, plans, stage, now);
      const selected = all.find((p) => p.key === key)!;
      expect(selected.band.length).toBeGreaterThan(0);
      expect(selected.done).toBe(0);
      expect(selected.proven).toBe(-1);
      expect(selected.workingStage).toBe(stage);
      expect(selected.practice.id).toBe(selected.band[0]!.id);
      for (const other of courses) {
        expect(workingIndex(plans, other)).toBe(floors[other][key === other ? stage : 3]);
      }
      expect(journey(s, [], now).active.stage.id).toBe('patterns');
    });
  }
);
it('recommends trials conservatively from MIDI setup without promoting the player', () => {
  const s = {
    ...base,
    firstSession: {
      profile: { ...freshRun(), preview: false, answers: { ear: 'Strong' as const } },
    },
  };
  const profile = profiles([], s).find((p) => p.key === 'ear')!;
  expect(suggestedCheck(s, profile)).toBe(1);
  expect(profile.started).toBe(false);
  expect(startIndex(entryFor(s, 'ear'))).toBe(0);
  s.firstSession.profile.preview = true;
  expect(suggestedCheck(s, profile)).toBe(0);
});
it('a new placement beats old unfinished work, keeps history, then follows the new check', () => {
  const s = choose('reading', 1);
  const old = read('old', 12, { ts: now - day, result: 'retry' });
  const rows = [row([old])];
  expect(coachedPlan(s, [], rows, now, 10, 'reading').pick?.index).toEqual(3);
  const next = read('new', 4, { ts: now - 1, result: 'retry' });
  const after = profiles([row([old, next])], s)[0]!;
  expect(after.all[12]?.latest?.result).toBe('retry');
  expect(after.practice.index).toBe(4);
  expect(after.status).toBe('Revisit');
  expect(coachedPlan(s, [], [row([old, next])], now, 10, 'reading').pick?.index).toBe(4);
});
it('separates novel scores and prompts from guided repeats and future work', () => {
  const heard = (fingerprint: string) =>
    played({ ear: { id: ear[0]!.id, fingerprint, accuracy: 1, listens: 1, seed: 2 } });
  const all = profiles([
    row([
      read('a'),
      read('a'),
      read('b', 0, { mode: 'guided' }),
      read('c', 0, { ts: now + 1 }),
      heard('a'),
      heard('a'),
      heard('b'),
    ]),
  ]);
  expect(all[0]!.practice.evidence).toBe('1 of 3 fresh pages');
  expect(all[1]!.practice.evidence).toContain('2 of ');
  expect(all[0]!.done).toBe(0);
});
it('keeps the demonstrated stage after an earlier retry', () => {
  const earlier = levels
    .slice(0, 3)
    .flatMap((_, i) => ['a', 'b', 'c'].map((name) => read(name, i, { ts: now - day })));
  const profile = profiles([row([...earlier, read('new', 0, { result: 'retry' })])])[0]!;
  expect(profile.proven).toBe(0);
  expect(profile.workingStage).toBe(1);
  expect(profile.practiceStage).toBe(0);
  expect(profile.status).toBe('Revisit');
});
it('treats a hint, a tense pass and a guided performance as practice', () => {
  const theory = {
    id: topics[0]!.id,
    variant: 0,
    source: 'screen' as const,
    helped: true,
    mistakes: 0,
    prediction: 'first' as const,
    ts: now,
  };
  const tech = { lesson: patterns[0]!.id, ease: 'tense' as const, take, message: '' };
  const all = profiles([
    row([
      played({ technique: tech }),
      played({ mode: 'guided', technique: { ...tech, ease: 'easy' } }),
      played({ theory }),
    ]),
  ]);
  expect(all.every((p) => !p.done)).toBe(true);
  expect(all.find((p) => p.key === 'theory')?.status).toBe('Revisit');
});
it('requires separate piano evidence for musicality and unlit choices for improvisation', () => {
  const l = sounds[0]!;
  const version = {
    ts: now,
    id: l.id,
    shape: l.target,
    firstTry: true,
    help: false,
    heard: true,
    source: 'screen' as const,
    targets: [],
    take,
  };
  const setup = { ...setupFor(ideas[0]!), lights: true };
  const s: Settings = {
    ...base,
    musicality: { sketches: [version] },
    improv: {
      kept: [now],
      takes: [
        { ts: now, setup, source: 'screen', notes: [{ pitch: 60, beat: 0, length: 1 }] },
      ],
    },
  };
  const goal = (key: Course) => profiles([], s).find((p) => p.key === key)!.band[0]!;
  expect(goal('musicality')).toMatchObject({ done: true, met: false });
  expect(goal('improv')).toMatchObject({ done: true, met: false });
  s.musicality!.reviews = [
    { ts: now, id: l.id, source: 'self', clear: true, text: 'Clear' },
  ];
  setup.lights = false;
  expect(goal('musicality').met).toBe(true);
  expect(goal('improv').met).toBe(true);
});
it('requires all skills, played repertoire and the complete unfamiliar exam set', () => {
  const stage = journey(base, [], now).active;
  const exam = examPlan(
    [
      row(
        papers.map((paper) =>
          played({
            exam: {
              stage: 'notes',
              paper,
              title: paper,
              item: paper,
              accuracy: 1,
              cue: '',
            },
          })
        )
      ),
    ],
    now
  ).current;
  const all = profiles().map((p) => ({ ...p, met: true }));
  const learned = { ...stage, done: true };
  expect(stageMastery(learned, all, exam, true)).toMatchObject({
    met: 6,
    verified: 0,
    complete: false,
  });
  const demonstrated = all.map((p) => ({ ...p, proof: { ...p.proof, verified: true } }));
  expect(stageMastery(stage, demonstrated, exam, true).complete).toBe(false);
  expect(
    stageMastery(learned, demonstrated, examPlan([], now).current, true).complete
  ).toBe(false);
  expect(stageMastery(learned, demonstrated.slice(1), exam, true).complete).toBe(false);
  expect(stageMastery(learned, demonstrated, exam, false).complete).toBe(false);
  expect(stageMastery(learned, demonstrated, exam, true).complete).toBe(true);
});
it('sends a weaker skill back to the specific piece and clears it on an unassisted return', () => {
  const point = {
    song: 'fur-elise' as const,
    bar: 2,
    full: true,
    side: 'right' as const,
    compact: true,
  };
  const e = { ts: now - day, misses: 1, helped: true, listens: 1 };
  const s: Settings = {
    ...base,
    path: { start: 'shapes' },
    barPractice: remember(undefined, point, 'ear', e),
  };
  const rows = [
    row([
      played({
        ear: { id: ear[7]!.id, fingerprint: 'one', accuracy: 1, seed: 5, listens: 1 },
      }),
    ]),
  ];
  expect(transferNeed(s, now)?.key).toBe('ear');
  const plan = coachedPlan(s, [], rows, now);
  expect(plan.adaptation?.transfer?.key).toBe('ear');
  expect(plan.pick?.track).toBe('ear');
  expect(plan.place?.bar).toBe(2);
  s.barPractice = remember(s.barPractice, point, 'ear', {
    ...e,
    misses: 0,
    helped: false,
    ts: now,
  });
  expect(transferNeed(s, now)).toBeUndefined();
});
it('adapts the coach to an uneven starting point and protects a technique rest day', () => {
  const s = choose('ear', 0);
  const plans = skillPlans(s, [], now);
  expect(skillNeed(plans, s, 3, now).first?.key).toBe('ear');
  expect(coachedPlan(s, [], [], now).options.find((p) => p.track === 'ear')?.index).toBe(
    0
  );
  expect(coachedPlan(s, [], [], now, 10, 'improv').pick?.track).toBe('improv');
  const resting = { ...choose('technique', 0), technique: { restAt: now } };
  expect(skillNeed(skillPlans(resting, [], now), resting, 3, now).first).toBeUndefined();
  expect(coachedPlan(resting, [], [], now).technique).toBeUndefined();
});
it('offers a gentler check after a miss without jumping stages on limited proof', () => {
  expect(placementAdvice('retry', 0).stage).toBe(0);
  expect(placementAdvice('retry', 4).stage).toBe(3);
  for (const outcome of ['practice', 'independent', 'kept', 'listening'] as const)
    expect(placementAdvice(outcome, 4).stage).toBe(4);
});

it('uses an unfamiliar paper to choose a skill until a later pass clears the gap', () => {
  const exam = {
    stage: 'notes',
    paper: 'reading' as const,
    item: 'fresh',
    title: 'New page',
    accuracy: 0.6,
    cue: 'Watch the first change.',
  };
  const rows = [row([played({ exam, result: 'retry', ts: now - day })])];
  const need = () => skillNeed(skillPlans(base, rows, now), base, 0, now).first;
  expect(need()?.key).toBe('reading');
  expect(need()?.reason).toContain('stage check');
  rows.push(row([played({ exam: { ...exam, item: 'another', accuracy: 1 } })]));
  expect(need()).toBeUndefined();
});
