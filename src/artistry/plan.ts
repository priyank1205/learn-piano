import type { ClipNote } from '../audio/index.ts';
import type { Level } from '../reading/levels.ts';
import type { CourseId } from '../song/course/plan.ts';
import { dayStart } from '../store/weeks.ts';

export const path = [
  {
    name: 'Read the clues',
    aim: 'Find one detail in the score. Decide how it should sound before hearing anyone else play it.',
  },
  {
    name: 'Question your habits',
    aim: 'Try a different sound on a new score. Let your ears choose between two convincing readings.',
  },
  {
    name: 'Lead the rehearsal',
    aim: 'Take a whole piece from first read to performance. Find your own trouble spot and design the fix.',
  },
  {
    name: 'Leave the studio',
    aim: 'Learn a whole unfamiliar piece with the app closed. Come back on another day to test what stayed.',
  },
];
export const colours = [
  'Timing',
  'Articulation',
  'Balance',
  'Tone',
  'Pedal',
  'Phrasing',
  'Other',
] as const;
export type Colour = (typeof colours)[number];
export type Source =
  | { kind: 'page'; level: Level['id']; seed: number; phrase: string; title: string }
  | { kind: 'work'; id: CourseId; title: string }
  | { kind: 'paper'; title: string };

export type Take = { mode: 'midi' | 'screen'; notes: ClipNote[] } | { mode: 'self' };
export type MapNote = { spot: string; intent: string; first: string; colour: Colour };
export type Choice = { pick: 0 | 1; why: string; shuffled?: boolean };
export type Return = {
  ts: number;
  recall: string;
  result: 'clear' | 'lost' | 'blurred' | 'help';
  change: string;
  listener?: string;
};
export type Project = {
  source: Source;
  stage: number;
  started: number;
  updated: number;
  bars?: [number, number];
  map?: MapNote;
  a?: Take;
  other?: string;
  b?: Take;
  flipped?: boolean;
  choice?: Choice;
  rehearsal?: string;
  landmark?: string;
  check?: Pick<Return, 'ts' | 'recall' | 'result'>;
  studied?: number;
  returns?: Return[];
};
export type State = {
  active?: boolean;
  current?: Project;
  history?: Project[];
  parked?: Project[];
};
export const attempts = (s?: State) => [
  ...(s?.current ? [s.current] : []),
  ...(s?.history ?? []),
  ...(s?.parked ?? []),
];
export const phrases = (s?: State) =>
  attempts(s).flatMap((p) => (p.source.kind === 'page' ? [p.source.phrase] : []));
export const key = (text: string) =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
export function same(a: Source, b: Source) {
  if (a.kind === 'page' || b.kind === 'page')
    return a.kind === 'page' && b.kind === 'page' && a.phrase === b.phrase;
  return (
    (a.kind === 'work' && b.kind === 'work' && a.id === b.id) ||
    key(a.title) === key(b.title)
  );
}
export const offline = (p: Project) => p.stage === path.length - 1;
export const keep = (p: Project) => (p.choice?.pick ? p.other : p.map?.first);
export const isPair = (p: Project) =>
  !!p.a && !!p.b && p.a.mode !== 'self' && p.a.mode === p.b.mode;
export const order = (p: Project): [0 | 1, 0 | 1] => (p.flipped ? [1, 0] : [0, 1]);
export const retries = {
  lost: 'Start at a landmark inside the music. Connect the bar before it, then approach it from farther back.',
  blurred:
    'Sing the sound you meant. Try exaggerating it once, then scale it back until the line still speaks.',
  help: 'Put the guide away. Rebuild one small section from the score and choose your own starting points.',
};
export const assisted = (p: Project) =>
  offline(p) && p.returns?.some((r) => r.result === 'help');
export function stepOf(p: Project, now: number) {
  if (p.check) {
    if (offline(p) && p.check.result === 'clear') {
      if (!p.map) return 'details';
      if (!p.choice) return 'alternatives';
    }
    return 'reflect';
  }
  if (p.studied !== undefined)
    return dayStart(p.studied) >= dayStart(now) ? 'wait' : 'return';
  if (offline(p)) return 'away';
  if (!p.map) return 'map';
  if (!p.a) return 'first';
  if (!p.other) return 'contrast';
  if (!p.b) return 'second';
  if (!p.choice) return 'listen';
  if (!p.rehearsal) return 'plan';
  return 'away';
}
export const titles = {
  start: 'Choose an unfamiliar score',
  map: 'What do you hear on the page?',
  first: 'Play your first reading',
  contrast: 'What else could it mean?',
  second: 'Play the other reading',
  listen: 'Which one speaks to you?',
  plan: 'Design your rehearsal',
  away: 'Take the score with you',
  wait: 'Let it settle overnight',
  return: 'Play before looking back',
  details: 'Where did you find your sound?',
  alternatives: 'What made the difference?',
  reflect: 'What will you take with you?',
};
export function plan(s: State | undefined, now: number) {
  const history = (s?.history ?? []).filter(
    (p) => p.returns?.[0]?.result === 'clear' && p.updated <= now
  );
  const count = path.findIndex(
    (_, i) => !history.some((p) => p.stage === i && !assisted(p))
  );
  const earned = count === -1 ? path.length : count;
  const current = s?.current;
  const stage = current?.stage ?? Math.min(earned, path.length - 1);
  const step = current ? stepOf(current, now) : 'start';
  const latest = history[0];
  return {
    history,
    latest,
    current,
    step,
    stage,
    count: earned,
    total: path.length,
    title: titles[step],
    whole: stage >= 2,
    available:
      step !== 'wait' &&
      !!(
        current ||
        (earned < path.length && (!latest || latest.updated < dayStart(now)))
      ),
  };
}

export type Action =
  | { type: 'start'; source: Source }
  | { type: 'focus'; bars?: [number, number] }
  | { type: 'park' }
  | { type: 'resume'; started: number }
  | { type: 'map'; map: MapNote }
  | { type: 'first'; take: Take }
  | { type: 'second'; take: Take; flipped: boolean }
  | { type: 'contrast'; other: string }
  | { type: 'listen'; choice: Choice }
  | { type: 'redo' }
  | { type: 'plan'; rehearsal: string; landmark?: string }
  | { type: 'away' }
  | { type: 'return'; recall: string; result: Return['result'] }
  | { type: 'details'; map: MapNote }
  | { type: 'alternatives'; other: string; why: string; rehearsal: string }
  | { type: 'reflect'; change: string; listener?: string };

export const valid = (...lines: string[]) =>
  lines.every((line) => key(line).length > 0 && line.length <= 360);
const mapped = (m: MapNote) =>
  valid(m.spot, m.intent, m.first) && colours.includes(m.colour);
export const distinct = (a: string, b: string) => valid(a, b) && key(a) !== key(b);
export const limit = 512;
export function playable(t: Take) {
  return (
    t.mode === 'self' ||
    (t.notes.length >= 2 &&
      t.notes.length <= limit &&
      t.notes.every(
        (n) =>
          Number.isInteger(n.pitch) &&
          n.pitch >= 0 &&
          n.pitch <= 127 &&
          n.at >= 0 &&
          n.duration > 0 &&
          n.at + n.duration <= 95
      ))
  );
}

// Only the next action can advance a score. A return is a pianist's report,
// never an exam result, MIDI grade or an endorsement by a listener.
export function update(s: State = {}, a: Action, now: number): State {
  const q = plan(s, now);
  const p = q.current;
  const invalid = () => {
    throw new Error('This step has changed. Reopen your score and try again.');
  };
  if (a.type === 'start') {
    const source = a.source;
    if (
      p ||
      attempts(s).some((x) => same(x.source, source)) ||
      !valid(source.title) ||
      (q.whole && source.kind === 'page')
    )
      return invalid();
    return { ...s, current: { stage: q.stage, source, started: now, updated: now } };
  }
  if (a.type === 'resume') {
    const target = s.parked?.find((x) => x.started === a.started);
    if (p || !target || now < target.updated) return invalid();
    return { ...s, current: target, parked: s.parked?.filter((x) => x !== target) };
  }
  if (!p || now < p.updated) return invalid();
  if (a.type === 'park')
    return { ...s, current: undefined, parked: [p, ...(s.parked ?? [])] };
  const save = (patch: Partial<Project>): State => ({
    ...s,
    current: { ...p, ...patch, updated: now },
  });
  if (a.type === 'redo' && (q.step === 'listen' || q.step === 'plan')) {
    return save({
      a: undefined,
      other: undefined,
      b: undefined,
      flipped: undefined,
      choice: undefined,
    });
  }
  if (a.type === 'focus') {
    if (
      q.step !== 'map' ||
      p.source.kind !== 'work' ||
      (a.bars &&
        (!a.bars.every(Number.isInteger) || a.bars[0] < 0 || a.bars[0] > a.bars[1]))
    )
      return invalid();
    return save({ bars: a.bars });
  }
  if (q.step !== a.type) return invalid();
  switch (a.type) {
    case 'map':
      if (mapped(a.map)) return save({ map: a.map });
      break;
    case 'first':
      if (playable(a.take)) return save({ a: a.take });
      break;
    case 'contrast':
      if (distinct(p.map!.first, a.other)) return save({ other: a.other });
      break;
    case 'second':
      if (playable(a.take))
        return save({
          b: a.take,
          flipped: a.take.mode !== 'self' && a.take.mode === p.a?.mode && a.flipped,
        });
      break;
    case 'listen':
      if (valid(a.choice.why)) return save({ choice: a.choice });
      break;
    case 'plan':
      if (valid(a.rehearsal) && (p.stage !== 2 || valid(a.landmark ?? '')))
        return save({ rehearsal: a.rehearsal, landmark: a.landmark });
      break;
    case 'away':
      return save({ studied: now });
    case 'return':
      if (valid(a.recall))
        return save({ check: { ts: now, recall: a.recall, result: a.result } });
      break;
    case 'details':
      if (mapped(a.map)) return save({ map: a.map });
      break;
    case 'alternatives':
      if (valid(a.why, a.rehearsal) && distinct(p.map!.first, a.other))
        return save({
          other: a.other,
          choice: { pick: 0, why: a.why },
          rehearsal: a.rehearsal,
        });
      break;
    case 'reflect': {
      if (!valid(a.change)) break;
      const report = { ...p.check!, change: a.change, listener: a.listener };
      const returns = [report, ...(p.returns ?? [])];
      if (report.result !== 'clear')
        return save({ returns, studied: undefined, check: undefined });
      return {
        ...s,
        current: undefined,
        history: [
          { ...p, check: undefined, returns, updated: now },
          ...(s.history ?? []),
        ],
      };
    }
  }
  return invalid();
}
export type Send = (action: Action) => void;
