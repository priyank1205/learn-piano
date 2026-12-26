import { attempts as projects, key, phrases } from '../artistry/plan.ts';
import type { Study } from '../curriculum/patterns.ts';
import { names } from '../curriculum/patterns.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { generate, excerpt, type Exercise } from '../ear/music.ts';
import { lessons as earLessons, type Lesson as EarLesson } from '../ear/lessons.ts';
import { levels, type Level } from '../reading/levels.ts';
import { arrangement, compose, type Score } from '../reading/music.ts';
import { isEdition } from '../song/editions/index.ts';
import { isSong, songIds, piece, type SongId } from '../song/catalog.ts';
import { stageOf } from '../mastery/repertoire.ts';
import { isOwn } from '../lesson/plan.ts';
import { byId, url as techniqueUrl, detail } from '../technique/course.ts';
import {
  build,
  handLabel,
  pattern,
  patternId,
  type Exercise as Pattern,
  type Family,
  type Hand,
  type Options,
} from '../technique/music.ts';
import type { SessionRow, Settings } from '../store/types.ts';
import { notate, passagesIn, ready } from './notate.ts';
import { examAttempts, type Paper } from './plan.ts';

interface Common {
  paper: Paper;
  stage: string;
  item: string;
  title: string;
  detail: string;
  /** Where to practise this skill afterwards. */
  practice: { title: string; href: string };
}
export interface TechniqueTask extends Common {
  paper: 'technique';
  exercise: Pattern;
  study: Study;
  bpm: number;
  /** Written out only for patterns that have no standard name. */
  spelled?: string;
}
export interface ScoreTask extends Common {
  paper: 'reading' | 'piece';
  score: Score;
  study: Study;
  bpm: number;
  seconds: number;
  song?: SongId;
}
export interface EarTask extends Common {
  paper: 'ear';
  lesson: EarLesson;
  rounds: Exercise[];
}
export type Task = TechniqueTask | ScoreTask | EarTask;
type Random = () => number;
const choose = <T>(from: readonly T[], random: Random) =>
  from[Math.floor(random() * from.length)]!;
function shuffle<T>(from: readonly T[], random: Random) {
  const list = [...from];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

type Pool = {
  family: Family;
  roots: string;
  hands: Hand[];
  octaves: 1 | 2;
  division: 1 | 2 | 4;
  bpm: number;
};
const pool = (
  family: Family,
  roots: string,
  hands: Hand[],
  octaves: 1 | 2,
  division: 1 | 2 | 4,
  bpm: number
): Pool => ({ family, roots, hands, octaves, division, bpm });
const one: Hand[] = ['Right', 'Left'];
const both: Hand[] = ['Both'];
const every = 'C G D A E B Gb Db Ab Eb Bb F';
const minors = 'A E B F# C# G# Eb Bb F C G D';

// Short patterns for the two stages before scales. Fingerings match the
// lessons that teach them.
export const patterns: [string, Pattern][][] = [
  [
    ['Up and back', pattern('Right', 'C4 D4 E4 D4 C4', '12321', 52)],
    ['Down and back', pattern('Right', 'E4 D4 C4 D4 E4', '32123', 52)],
    ['Up and back', pattern('Left', 'C3 D3 E3 D3 C3', '54345', 52)],
    ['Step and repeat', pattern('Right', 'C4 C4 D4 D4 E4 D4 C4', '1122321', 52)],
  ],
  [
    ['Five notes', pattern('Right', 'C4 D4 E4 F4 G4 F4 E4 D4 C4', '123454321', 60)],
    ['Five notes', pattern('Left', 'C3 D3 E3 F3 G3 F3 E3 D3 C3', '543212345', 60)],
    ['Skips', pattern('Right', 'C4 E4 D4 F4 E4 G4 E4 C4', '13243531', 60)],
    ['Skips', pattern('Left', 'C3 E3 D3 F3 E3 G3 E3 C3', '53423135', 60)],
  ],
];

interface Blueprint {
  technique: Pool[];
  reading: Level['id'][];
  /** Repertoire stages an unseen passage may come from. */
  from: number[];
  bars: number;
  /** Fastest attack rate asked of a passage nobody has practised. */
  rate: number;
  ear: { ids: EarLesson['id'][]; rounds: number };
}
// One row per path stage. Reading sits a step behind the newest symbols on
// the path, because this is a first look with no second try.
const blueprints: Blueprint[] = [
  {
    technique: [],
    reading: ['pulse'],
    from: [1],
    bars: 2,
    rate: 1.2,
    ear: { ids: ['direction', 'skip'], rounds: 4 },
  },
  {
    technique: [],
    reading: ['pulse', 'hold'],
    from: [2],
    bars: 2,
    rate: 1.4,
    ear: { ids: ['echo'], rounds: 3 },
  },
  {
    technique: [pool('Major scale', 'C G D', one, 1, 1, 72)],
    reading: ['rest', 'waltz'],
    from: [2, 3],
    bars: 4,
    rate: 1.8,
    ear: { ids: ['third'], rounds: 4 },
  },
  {
    technique: [
      pool('Major scale', 'C G D A E', one, 1, 2, 66),
      pool('Major arpeggio', 'C G F', one, 1, 2, 66),
      pool('Minor arpeggio', 'A E', one, 1, 2, 66),
    ],
    reading: ['pairs', 'flat'],
    from: [3, 4],
    bars: 4,
    rate: 2.4,
    ear: { ids: ['pentatonic', 'inversion'], rounds: 3 },
  },
  {
    technique: [
      pool('Major scale', 'F Bb Eb Ab Db', one, 1, 2, 76),
      pool('Major scale', 'C G D', both, 1, 2, 72),
      pool('Major arpeggio', 'C G F', both, 1, 2, 60),
    ],
    reading: ['keys', 'ledger', 'together'],
    from: [4, 5],
    bars: 4,
    rate: 3,
    ear: { ids: ['bass', 'top'], rounds: 2 },
  },
  {
    technique: [
      pool('Natural minor', 'A D E', both, 1, 2, 80),
      pool('Harmonic minor', 'A D E', both, 1, 2, 80),
      pool('Major arpeggio', 'C G D F', both, 2, 2, 66),
    ],
    reading: ['broken', 'dotted'],
    from: [5, 6],
    bars: 4,
    rate: 3.6,
    ear: { ids: ['loop'], rounds: 2 },
  },
  {
    technique: [
      pool('Major scale', every, both, 2, 2, 90),
      pool('Harmonic minor', 'A D E G C', both, 2, 2, 84),
      pool('Major arpeggio', 'C G D A E F', both, 2, 2, 84),
    ],
    reading: ['tie', 'compound'],
    from: [6, 7],
    bars: 4,
    rate: 4.2,
    ear: { ids: ['melody'], rounds: 2 },
  },
  {
    technique: [
      pool('Major scale', every, both, 2, 4, 72),
      pool('Harmonic minor', minors, both, 2, 4, 66),
      pool('Major arpeggio', every, both, 2, 4, 54),
      pool('Minor arpeggio', minors, both, 2, 4, 54),
    ],
    reading: ['minor', 'runs'],
    from: [7, 8],
    bars: 4,
    rate: 5,
    ear: { ids: ['colour', 'minor'], rounds: 2 },
  },
  {
    technique: [
      pool('Major scale', every, both, 2, 4, 96),
      pool('Harmonic minor', minors, both, 2, 4, 92),
      pool('Melodic minor', minors, both, 2, 4, 84),
      pool('Major arpeggio', every, both, 2, 4, 72),
      pool('Minor arpeggio', minors, both, 2, 4, 72),
    ],
    reading: ['concert'],
    from: [8, 9],
    bars: 8,
    rate: 6,
    ear: { ids: ['arrange'], rounds: 1 },
  },
];
export const blueprintOf = (stage: string) =>
  blueprints[syllabus.findIndex((s) => s.id === stage)]!;

/** A line for each paper, before anything is drawn. */
export function outline(stage: string): Record<Paper, string> {
  const b = blueprintOf(stage);
  const kinds = [...new Set(b.technique.map((p) => p.family.split(' ').at(-1)!))];
  const ear = b.ear.ids.map((id) => earLessons.find((l) => l.id === id)!.title);
  return {
    technique: kinds.length
      ? 'One ' + kinds.join(' or ') + ', drawn from the keys at this stage'
      : 'One short pattern, right or left hand',
    reading: 'A new page. 30 seconds to look, then play',
    piece:
      b.bars +
      (stage === syllabus[0]!.id ? ' bars, right hand only,' : ' bars') +
      ' of a piece you haven’t opened. 3 minutes to prepare',
    ear:
      ear.join(' · ') +
      ' · ' +
      b.ear.rounds +
      (b.ear.rounds === 1 ? ' round' : ' rounds'),
  };
}

function technique(stage: string, random: Random): TechniqueTask {
  const b = blueprintOf(stage);
  if (!b.technique.length) {
    const [title, exercise] = choose(
      patterns[stage === syllabus[0]!.id ? 0 : 1]!,
      random
    );
    const lesson = byId(
      exercise.hand === 'Left'
        ? 'five-left'
        : stage === syllabus[0]!.id
          ? 'walking'
          : 'five-right'
    )!;
    return {
      paper: 'technique',
      stage,
      item: [exercise.hand, ...exercise.steps.map((s) => s.keys[0])].join('.'),
      title,
      detail: handLabel(exercise.hand) + ' · One note per beat',
      exercise,
      study: { ...exercise, title },
      bpm: exercise.bpm!,
      spelled: exercise.steps.map((s) => names(s.keys, exercise)).join('  '),
      practice: { title: lesson.title, href: techniqueUrl(lesson) },
    };
  }
  const from = choose(b.technique, random);
  const options: Options = {
    family: from.family,
    root: choose(from.roots.split(' '), random),
    hand: choose(from.hands, random),
    octaves: from.octaves,
    division: from.division,
  };
  const exercise = build(options, from.bpm);
  const lesson = byId(patternId(options))!;
  return {
    paper: 'technique',
    stage,
    item: patternId(options),
    title: exercise.title,
    detail: detail(lesson) + ' · Up and back',
    exercise,
    study: exercise,
    bpm: from.bpm,
    practice: { title: exercise.title, href: techniqueUrl(lesson) },
  };
}

function reading(stage: string, seen: ReadonlySet<string>, random: Random): ScoreTask {
  const id = choose(blueprintOf(stage).reading, random);
  const level = levels.find((l) => l.id === id)!;
  const seed = () => Math.floor(random() * 2 ** 32);
  let page = compose(level, seed());
  // The first stage has only met the treble staff.
  const allowed = () => stage !== syllabus[0]!.id || page.staves[0] === 'treble';
  for (let i = 0; i < 200 && (seen.has(page.phrase) || !allowed()); i++)
    page = compose(level, seed());
  const score = arrangement(page);
  return {
    paper: 'reading',
    stage,
    item: page.phrase,
    title: page.key,
    detail: level.bars + ' bars · ' + level.bpm + ' bpm',
    score,
    study: score.study,
    bpm: level.bpm,
    seconds: 30,
    practice: { title: level.title, href: '#/reading?level=' + level.id },
  };
}

type Exposure = Pick<
  Settings,
  | 'songGoal'
  | 'savedSongs'
  | 'barPractice'
  | 'validation'
  | 'independent'
  | 'independence'
  | 'musicianship'
  | 'live'
  | 'portfolio'
  | 'skillPages'
  | 'recital'
  | 'diploma'
>;

const nameCache = new Map<SongId, string[]>();
/** A book entry can also be a library score. Match common title orders
 * without collapsing every composer's prelude into the same work. */
function scoreNames(id: SongId) {
  const cached = nameCache.get(id);
  if (cached) return cached;
  const { title, composer } = piece(id);
  const last = composer?.split(' ').at(-1);
  const aliases =
    composer && last
      ? [title, composer + title, title + composer, last + title, title + last].map(key)
      : [key(title)];
  nameCache.set(id, aliases);
  return aliases;
}

/** The first look counts even for a project set aside before playing. */
function introduced(settings: Exposure) {
  const plan = settings.independence;
  if (
    !plan &&
    !settings.independent &&
    !settings.musicianship?.applications &&
    !settings.live?.projects
  )
    return { works: [], titles: new Set<string>() };
  const sources = [
    ...projects(settings.independent),
    ...(plan?.current ? [plan.current] : []),
    ...(plan?.parked ?? []),
    ...(plan?.history ?? []),
  ].map((p) => p.source);
  const works: SongId[] = sources.flatMap((s) => (s.kind === 'work' ? [s.id] : []));
  const titles = new Set(
    sources.flatMap((s) => (s.kind === 'paper' ? [key(s.title)] : []))
  );
  for (const entries of Object.values(settings.musicianship?.applications ?? {}))
    for (const r of entries)
      if (r.kind === 'choose') {
        if (r.selection) works.push(r.selection.song);
        else titles.add(key(r.work));
      }
  for (const p of settings.live?.projects ?? []) {
    if (p.song) works.push(p.song);
    else titles.add(key(p.title));
  }
  return { works, titles };
}

/** Pieces this app has seen you open, save or be examined on. */
function exposureOf(rows: readonly SessionRow[], settings: Exposure) {
  const known = new Set<string>(settings.savedSongs ?? []);
  const add = (id?: string) => id && known.add(id);
  for (const p of settings.skillPages ?? []) add(p.song);
  for (const r of settings.recital?.reviews ?? []) add(r.id);
  for (const r of settings.diploma?.reviews ?? []) add(r.id);
  const { works, titles } = introduced(settings);
  for (const id of works) add(id);
  for (const take of settings.portfolio?.sketches ?? []) add(take.selection.song);
  if (titles.size)
    for (const id of songIds)
      if (scoreNames(id).some((name) => titles.has(name))) add(id);
  add(settings.songGoal);
  for (const check of settings.validation?.checks ?? []) add(check.key.split('/')[1]);
  for (const { point } of Object.values(settings.barPractice ?? {})) add(point.song);
  for (const r of rows) {
    add(r.song?.id);
    add(r.daily?.mastery?.song);
    add(r.daily?.recall?.song);
    add(r.daily?.coach?.applied?.point.song);
    add(r.daily?.coach?.tune?.id);
    add(r.daily?.coach?.rehearsal?.selection.song);
    for (const a of r.studies ?? []) {
      add(a.proof?.page.song);
      add(a.rehearsal?.selection.song);
      add(a.stagePiece?.id);
      add(a.performance?.selection?.song);
      if (a.piece && !isOwn(a.piece.id)) add(a.piece.id as SongId);
      if (a.exam?.paper === 'piece') add(a.exam.item.split('/')[0]);
    }
  }
  return { known, titles };
}

export function familiarScores(rows: readonly SessionRow[], settings: Exposure) {
  const { known, titles } = exposureOf(rows, settings);
  for (const id of known)
    if (isSong(id)) for (const name of scoreNames(id)) titles.add(name);
  return { known, titles };
}

export function familiar(rows: readonly SessionRow[], settings: Exposure) {
  return exposureOf(rows, settings).known;
}

export function passageTempo(tempo: number, fastest: number, rate: number) {
  return Math.max(
    40,
    Math.min(104, Math.round(Math.min(tempo * 0.75, rate * 60 * fastest)))
  );
}

async function unseen(
  stage: string,
  known: ReadonlySet<string>,
  seen: ReadonlySet<string>,
  random: Random
): Promise<ScoreTask> {
  const b = blueprintOf(stage);
  const candidates = shuffle(
    songIds.filter((id) => b.from.includes(stageOf(id)) && !known.has(id)),
    random
  );
  for (const id of candidates) {
    await ready(id);
    const places = passagesIn(id, b.bars);
    if (!places.length) continue;
    const from = choose(places, random);
    const { page, tempo, fastest } = notate(id, from, b.bars)!;
    if (stage === syllabus[0]!.id) {
      // The bass staff and simultaneous hands are introduced in stage two.
      page.staves = ['treble'];
      page.marks = page.marks.filter((mark) => mark.staff === 'treble');
      if (!page.marks.some((mark) => mark.names.length)) continue;
    }
    const bpm = passageTempo(tempo, fastest, b.rate);
    page.level.bpm = bpm;
    const score = arrangement(page);
    return {
      paper: 'piece',
      stage,
      item: page.phrase,
      title: piece(id).title,
      detail:
        (piece(id).composer ? piece(id).composer + ' · ' : '') +
        'Bars ' +
        (from + 1) +
        ' to ' +
        (from + b.bars) +
        (isEdition(id) ? ' · Simplified layout' : ''),
      score,
      study: score.study,
      bpm,
      seconds: 180,
      song: id,
      practice: { title: piece(id).title, href: '#/songs?piece=' + id },
    };
  }
  // Someone who has opened everything at this stage still gets new material.
  const page = reading(stage, seen, random);
  return { ...page, paper: 'piece', title: 'New page', seconds: 180 };
}

function byEar(stage: string, seen: ReadonlySet<string>, random: Random): EarTask {
  const { ids, rounds } = blueprintOf(stage).ear;
  const id = choose(ids, random);
  const lesson = earLessons.find((l) => l.id === id)!;
  const used = new Set(seen);
  const list = Array.from({ length: rounds }, () => {
    let item = generate(lesson, Math.floor(random() * 2 ** 32));
    for (let i = 0; i < 60 && used.has(item.fingerprint); i++)
      item = generate(lesson, Math.floor(random() * 2 ** 32));
    used.add(item.fingerprint);
    return excerpt(item);
  });
  return {
    paper: 'ear',
    stage,
    item: list.map((e) => e.item.fingerprint).join(' '),
    title: lesson.title,
    detail:
      rounds +
      (rounds === 1 ? ' round' : ' rounds') +
      ' · Up to ' +
      lesson.limit +
      ' listens each',
    lesson,
    rounds: list,
    practice: { title: lesson.title, href: '#/ear?lesson=' + lesson.id },
  };
}

export async function draw(
  stage: string,
  paper: Paper,
  rows: readonly SessionRow[],
  settings: Exposure,
  now: number,
  random: Random = Math.random
): Promise<Task> {
  const seen = new Set([
    ...(settings.skillPages ?? []).map((p) => p.item),
    ...phrases(settings.independent),
    ...examAttempts(rows, now).flatMap((a) =>
      a.exam.paper === 'ear' ? a.exam.item.split(' ') : [a.exam.item]
    ),
    ...rows.flatMap((r) =>
      (r.studies ?? []).flatMap((a) =>
        a.reading ? [a.reading.phrase] : a.ear ? [a.ear.fingerprint] : []
      )
    ),
  ]);
  switch (paper) {
    case 'technique': {
      // Small pattern pools eventually repeat. Avoid the last pattern
      // whenever another draw is available, especially after a repair.
      const previous = examAttempts(rows, now).findLast(
        (a) => a.exam.stage === stage && a.exam.paper === paper
      );
      let draw = technique(stage, random);
      for (let i = 0; i < 12 && draw.item === previous?.exam.item; i++)
        draw = technique(stage, random);
      return draw;
    }
    case 'reading':
      return reading(stage, seen, random);
    case 'piece':
      return unseen(stage, familiar(rows, settings), seen, random);
    case 'ear':
      return byEar(stage, seen, random);
  }
}
