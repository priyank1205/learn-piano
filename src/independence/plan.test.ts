import { expect, it } from 'vitest';
import { adjust, planDay } from '../daily/schedule.ts';
import { historyLog } from '../history/log.ts';
import { DEFAULT_SETTINGS } from '../store/types.ts';
import { notebook, patterns } from './notebook.ts';
import type { DiagnosisEvent } from './diagnosis.ts';
import {
  plan,
  progress,
  projects,
  selfLed,
  update,
  type Action,
  type State,
} from './plan.ts';
import type { StageEvent } from './stage.ts';

const day = (n: number) => new Date(2026, 2, 7 + n).getTime();
function schedule(independence: State, now: number, minutes: number, rest = false) {
  const settings = {
    ...DEFAULT_SETTINGS,
    firstRunAt: day(-50),
    independence,
    coach: adjust(undefined, now, { rest }),
  };
  return planDay({ settings, now, rows: [], reps: [] }, { minutes }).lead;
}

it('offers a self-directed visit only with enough time, a fresh day and opt-in', () => {
  expect(schedule({}, day(0), 20)).toBeUndefined();
  expect(schedule({ active: true }, day(0), 10)?.href).toBe('#/independence');
  expect(schedule({ active: true }, day(0), 10, true)).toBeUndefined();
  expect(schedule({ active: true }, day(0), 3)).toBeUndefined();
  const ready = repaired(firstRun(start(true)));
  expect(schedule(ready, day(1) - 1, 20)).toBeUndefined();
  expect(schedule(ready, day(1), 10)).toBeUndefined();
  expect(schedule(ready, day(1), 20)).toMatchObject({
    area: 'independence',
    whole: true,
    title: 'What stayed?',
  });
  const away = update(ready, { type: 'park' }, day(1) - 1);
  expect(schedule(away, day(1) - 1, 20)).toBeUndefined();
  expect(schedule(away, day(1), 20)?.title).toContain(source.title);
  const stage = preparing(ready);
  expect(schedule(stage, day(2), 10)).toBeUndefined();
  expect(schedule(stage, day(2), 20)?.whole).toBe(true);
});

it('keeps the prediction out of history until the cold start is saved, even if set aside', () => {
  const ready = repaired(firstRun(start(true)));
  const history = (independence: State) =>
    historyLog(
      { ...DEFAULT_SETTINGS, firstRunAt: day(-50), independence },
      [],
      [],
      day(1)
    )
      .flatMap((visit) => visit.items)
      .filter((i) => i.area === 'artistry');
  expect(notebook(ready.current!)).not.toContain(reading.intent);
  expect(history(ready).length).toBeGreaterThan(0);
  for (const state of [ready, update(ready, { type: 'park' }, day(0) + 100)]) {
    expect(
      history(state).every((i) => !i.note && !i.cue && i.detail?.includes('reopen'))
    ).toBe(true);
  }
  expect(
    history(update(ready, recall, day(1))).some((i) => i.detail?.includes('Bar 15'))
  ).toBe(true);
});

it('exports the player’s own notes and preserves journal events without awarding timed sessions or grades', () => {
  const state = perform(preparing(repaired(firstRun(start(true)))), 2, false);
  const project = state.history![0]!;
  const text = notebook(project);
  const card = text.split('Rehearsal journal')[0]!;
  expect(card).toContain('Rejoin · Pickup in bar 14');
  expect(card).toContain('Small hall, resonant bass · 10 min');
  expect(card).toContain(project.close!.lesson);
  for (const label of [
    reading.intent,
    'Bar 15',
    'Private mock concert',
    project.close!.lesson,
  ])
    expect(text).toContain(label);
  const visits = historyLog(
    { ...DEFAULT_SETTINGS, firstRunAt: day(-50), independence: state },
    [],
    [],
    day(5)
  );
  const entries = visits.flatMap((v) => v.items).filter((i) => i.area === 'artistry');
  expect(entries.some((i) => i.detail?.includes('Dress run'))).toBe(true);
  expect(
    entries.every(
      (i) => !i.check && i.href === '#/independence?journal=' + project.started
    )
  ).toBe(true);
  expect(visits.every((v) => v.minutes === undefined)).toBe(true);
  expect(patterns([project])[0]?.last?.change).toContain('softly');
});
const source = { kind: 'paper', title: 'K. Zhu · Sunlight' } as const;
const reading = {
  intent: 'The return sounds like an afterthought.',
  method: 'Sing the line, then make the accompaniment lighter.',
  sections: [
    { name: 'Opening', cue: 'Hear the low E.' },
    { name: 'Return', cue: 'Hear the pickup.' },
  ],
};
const start = (solo: boolean) =>
  update({ active: true }, { type: 'start', source, solo }, day(0));
const piece: Action = {
  type: 'piece',
  note: 'The return gets buried when both hands join.',
  minutes: 8,
};
const fix: DiagnosisEvent[] = [
  { type: 'locate', spot: 'Bar 15', issue: 'voicing', symptom: 'Lost the melody.' },
  {
    type: 'predict',
    cause: 'Too much middle voice.',
    experiment: 'Leave out the middle notes.',
    expected: 'The top line will carry.',
  },
  { type: 'observe', heard: 'I could follow the entire line.', result: 'supports' },
  {
    type: 'repair',
    change: 'Add the middle voice softly.',
    criterion: 'Sing through both joins on playback.',
  },
  { type: 'rejoin', heard: 'Both joins carried across.', result: 'held' },
];
const recall: Action = { type: 'recall', heard: 'The melody sang through the return.' };
const held: Action = { type: 'compare', result: 'held' };
const close: Action = {
  type: 'finish',
  lesson: 'Mark the returning voice before learning the passage.',
  own: true,
};
const dress: Extract<StageEvent, { type: 'dress' }> = {
  type: 'dress',
  minutes: 8,
  result: 'held',
  heard: 'The melody stayed in front.',
  by: 'self',
};
const inStudio = (state: State, event: StageEvent, now: number) =>
  update(state, { type: 'stage', event }, now);

function firstRun(s: State) {
  const mapped = update(s, { type: 'map', reading }, day(0) + 1);
  const connected = reading.sections.reduce(
    (state, _, index) =>
      update(
        state,
        {
          type: 'section',
          index,
          status: 'ready',
          note: 'I kept the pulse into the next idea.',
        },
        day(0) + 2 + index
      ),
    mapped
  );
  return update(connected, piece, day(0) + 4);
}

function repaired(state: State, n = 0) {
  return fix.reduce(
    (s, event, i) => update(s, { type: 'diagnose', event }, day(n) + 10 + i),
    state
  );
}

function preparing(s: State, n = 1) {
  const remembered = update(s, recall, day(n));
  const checked = update(remembered, held, day(n) + 1);
  const programme = inStudio(
    checked,
    {
      type: 'programme',
      order: [source.title],
      room: 'Small hall, resonant bass',
      minutes: 10,
    },
    day(n) + 2
  );
  return inStudio(
    programme,
    {
      type: 'anchors',
      entry: 'Opening E',
      rejoin: 'Pickup in bar 14',
      intention: reading.intent,
    },
    day(n) + 3
  );
}

function perform(s: State, n: number, audience: boolean) {
  const a = inStudio(s, dress, day(n));
  expect(plan(a, day(n))).toMatchObject({
    ready: false,
    substep: 'dress',
    due: day(n + 1),
  });
  expect(() => inStudio(a, dress, day(n + 1) - 1)).toThrow();
  const b = inStudio(a, { ...dress, result: 'recovered' }, day(n + 1));
  expect(plan(b, day(n + 1)).substep).toBe('decision');
  const decided = inStudio(
    b,
    {
      type: 'decision',
      choice: audience ? 'audience' : 'mock',
      why: 'Both returns carried into the next phrase.',
    },
    day(n + 1) + 1
  );
  expect(plan(decided, day(n + 1) + 1)).toMatchObject({
    ready: false,
    substep: 'debrief',
    needsListener: audience,
  });
  const played = inStudio(
    decided,
    {
      ...dress,
      type: 'debrief',
      audience,
      lesson: 'Allow more time for the first chord.',
    },
    day(n + 2)
  );
  expect(plan(played, day(n + 2)).id).toBe('finish');
  return update(played, close, day(n + 2) + 1);
}

it.each([false, true])(
  'takes a fresh score from the first map through a concert debrief (self-led %s)',
  (solo) => {
    const s = start(solo);
    expect(plan(s, day(0)).id).toBe('map');
    const rehearsal = firstRun(s);
    expect(plan(rehearsal, day(0) + 4)).toMatchObject({
      id: 'diagnose',
      substep: 'locate',
    });
    const ready = preparing(repaired(rehearsal));
    expect(plan(ready, day(1) + 4)).toMatchObject({
      phase: 3,
      substep: 'dress',
      minutes: 15,
      ready: false,
      due: day(2),
    });
    const archived = perform(ready, 2, solo);
    expect(archived.active).toBe(true);
    expect(archived.current).toBeUndefined();
    expect(plan(archived, day(4)).history).toHaveLength(0);
    const q = plan(archived, day(5));
    expect(q.history).toHaveLength(1);
    expect(q.performed).toHaveLength(solo ? 1 : 0);
    expect(q.solo).toHaveLength(solo ? 1 : 0);
    expect(q.latest?.close?.lesson).toBe(close.lesson);
    expect(selfLed(q.latest!)).toBe(solo);
    expect(() =>
      update(archived, { type: 'start', source, solo: true }, day(5))
    ).toThrow();
    expect(() => update(archived, close, day(5))).toThrow();
  }
);

it('makes section retries resumable and requires both joins before the whole run', () => {
  const s = start(true);
  expect(() =>
    update(
      s,
      {
        type: 'map',
        reading: {
          ...reading,
          sections: [reading.sections[0]!, { name: ' Opening ', cue: 'Another word' }],
        },
      },
      day(0) + 1
    )
  ).toThrow();
  const mapped = update(s, { type: 'map', reading }, day(0) + 1);
  const laterSection = update(
    mapped,
    { type: 'section', index: 1, status: 'repeat', note: 'The return rushes.' },
    day(0) + 2
  );
  expect(progress(laterSection.current!).next?.index).toBe(1);
  expect(notebook(laterSection.current!)).toContain('Next · Return · The return rushes.');
  const again = update(
    mapped,
    { type: 'section', index: 0, status: 'repeat', note: 'The bass is late.' },
    day(0) + 2
  );
  expect(progress(again.current!).next?.last?.note).toBe('The bass is late.');
  const saved = update(again, { type: 'park' }, day(0) + 3);
  expect(plan(saved, day(1)).resume?.started).toBe(day(0));
  expect(() => update(saved, { type: 'start', source, solo: true }, day(1))).toThrow();
  const another = update(
    saved,
    { type: 'start', source: { kind: 'paper', title: 'Another work' }, solo: false },
    day(1)
  );
  expect(() =>
    update(another, { type: 'resume', started: day(0) }, day(1) + 1)
  ).toThrow();
  const both = update(another, { type: 'park' }, day(1) + 1);
  const resumed = update(both, { type: 'resume', started: day(0) }, day(1) + 2);
  expect(projects(resumed)).toHaveLength(2);
  expect(resumed.current?.trials).toEqual(again.current?.trials);
  const steady = update(
    resumed,
    { type: 'section', index: 0, status: 'ready', note: 'Joined.' },
    day(1) + 3
  );
  expect(progress(steady.current!).next?.index).toBe(1);
  expect(() => update(steady, piece, day(1) + 4)).toThrow();
  expect(() =>
    update(
      steady,
      { type: 'section', index: 0, status: 'ready', note: 'Duplicate.' },
      day(1) + 4
    )
  ).toThrow();
});

it.each(['lost', 'help'] as const)(
  'requires another repair and another local day after a %s return',
  (result) => {
    const a = repaired(firstRun(start(true)));
    expect(plan(a, day(0) + 50)).toMatchObject({
      id: 'recall',
      available: false,
      due: day(1),
      minutes: 11,
    });
    expect(() => update(a, recall, day(1) - 1)).toThrow();
    expect(() => update(a, held, day(1))).toThrow();
    expect(() => update(a, { type: 'hints' }, day(1))).toThrow();
    const heard = update(a, recall, day(1));
    expect(plan(heard, day(1)).id).toBe('compare');
    expect(() => update(heard, recall, day(1) + 1)).toThrow();
    expect(() => update(heard, { type: 'hints' }, day(1) + 1)).toThrow();
    const retry = update(heard, { type: 'compare', result }, day(1) + 1);
    expect(plan(retry, day(1) + 1)).toMatchObject({ id: 'diagnose', substep: 'locate' });
    expect(retry.current?.repairs[0]?.check).toMatchObject({
      result,
      heard: recall.heard,
    });
    const b = repaired(retry, 1);
    expect(b.current?.repairs).toHaveLength(2);
    expect(() => update(b, recall, day(2) - 1)).toThrow();
    const q = plan(perform(preparing(b, 2), 3, false), day(6));
    expect(q.solo).toHaveLength(result === 'help' ? 0 : 1);
    expect(q.latest?.repairs[1]?.check?.result).toBe('held');
  }
);

it('keeps support visible after later self-directed success, including prompts in rehearsal', () => {
  const assisted = update(start(true), { type: 'hints' }, day(0) + 1);
  const guided = perform(preparing(repaired(firstRun(assisted))), 2, true);
  expect(plan(guided, day(5)).solo).toHaveLength(0);
  const s = preparing(repaired(firstRun(start(true))));
  const interrupted = inStudio(s, { ...dress, result: 'help' }, day(2));
  expect(plan(interrupted, day(2)).substep).toBe('repair');
  expect(() => update(interrupted, close, day(2) + 1)).toThrow();
  const repairedRun = inStudio(
    interrupted,
    { type: 'repair', note: 'I tried without an entry cue.' },
    day(2) + 1
  );
  const q = plan(perform(repairedRun, 3, true), day(6));
  expect(q.performed).toHaveLength(1);
  expect(q.solo).toHaveLength(0);
  expect(q.latest?.helped).toBe(day(2));
});
