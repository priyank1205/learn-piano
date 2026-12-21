import type { Focus } from '../daily/music.ts';

import { editions, isEdition } from './editions/index.ts';
import { miniatures } from './editions/miniatures.ts';
import { cover } from './editions/cover.ts';
import { starters } from './starters.ts';
import { classical } from './classical.ts';

// Duration is the time to the next attack. Optional fingering follows each
// note, since a moving hand can play the same pitch with different fingers.
type Note = [pitch: number, beats: number, finger?: 1 | 2 | 3 | 4 | 5];
interface Bar {
  left: number | [number, number];
  right: Note[];
}

export interface Piece {
  title: string;
  mood: string;
  genre: string;
  level:
    | 'Starter'
    | 'Beginner'
    | 'Improver'
    | 'Intermediate'
    | 'Upper intermediate'
    | 'Advanced'
    | 'Concert';
  stage?: number;
  reference?: string;
  skill: string;
  tip: string;
  skills: Focus[];
  focus: Focus;
  meter: 2 | 3 | 4;
  pickup?: Note[];
  composer?: string;
  edition?: string;
  cues?: string[];
  range?: [number, number];
  leftFingers?: Record<number, string>;
  tempo: number;
  titles: string[];
  bars: Bar[];
}

export const catalog = {
  'first-snow': {
    title: 'First Snow',
    mood: 'Calm',
    genre: 'Minimalist',
    level: 'Starter',
    skill: 'Smooth releases',
    tip: 'Use just C, D and E in your right hand. Lift one finger as the next lands.',
    focus: 'touch',
    skills: ['keys', 'touch'],
    meter: 4,
    tempo: 60,
    titles: ['A single flake', 'In the air', 'Soft footsteps', 'Stillness'],
    bars: [
      {
        left: 48,
        right: [
          [64, 2],
          [62, 1],
          [60, 1],
        ],
      },
      { left: 55, right: [[62, 4]] },
      {
        left: 48,
        right: [
          [60, 2],
          [62, 1],
          [64, 1],
        ],
      },
      {
        left: 55,
        right: [
          [62, 3],
          [60, 1],
        ],
      },
      {
        left: 48,
        right: [
          [64, 2],
          [62, 1],
          [60, 1],
        ],
      },
      {
        left: 55,
        right: [
          [62, 2],
          [64, 2],
        ],
      },
      {
        left: 55,
        right: [
          [62, 2],
          [60, 1],
          [62, 1],
        ],
      },
      { left: 48, right: [[60, 4]] },
    ],
  },
  'lantern-lake': {
    title: 'Lantern Lake',
    mood: 'Dreamy',
    genre: 'Waltz',
    level: 'Beginner',
    skill: 'Waltz rhythm',
    tip: 'Count in threes. Let your left hand ring while the melody moves.',
    focus: 'rhythm',
    skills: ['keys', 'rhythm', 'touch'],
    meter: 3,
    tempo: 66,
    titles: ['First light', 'Across the water', 'Reflections', 'Home again'],
    bars: [
      {
        left: 48,
        right: [
          [64, 1],
          [67, 1],
          [64, 1],
        ],
      },
      {
        left: 53,
        right: [
          [65, 2],
          [60, 1],
        ],
      },
      {
        left: 50,
        right: [
          [62, 1],
          [65, 1],
          [64, 1],
        ],
      },
      {
        left: 55,
        right: [
          [62, 2],
          [67, 1],
        ],
      },
      {
        left: 48,
        right: [
          [64, 1],
          [67, 1],
          [64, 1],
        ],
      },
      {
        left: 53,
        right: [
          [65, 1],
          [64, 1],
          [62, 1],
        ],
      },
      {
        left: 55,
        right: [
          [62, 1],
          [64, 1],
          [62, 1],
        ],
      },
      { left: 48, right: [[60, 3]] },
    ],
  },
  'paper-kites': {
    title: 'Paper Kites',
    mood: 'Bright',
    genre: 'Folk',
    level: 'Beginner',
    skill: 'Broken chords',
    tip: 'Trace a C chord one note at a time. Listen for the same shape on the way down.',
    focus: 'chords',
    skills: ['keys', 'chords', 'rhythm'],
    meter: 4,
    tempo: 78,
    titles: ['Lift off', 'A little gust', 'Loop the loop', 'Touchdown'],
    bars: [
      {
        left: 48,
        right: [
          [60, 1],
          [64, 1],
          [67, 2],
        ],
      },
      {
        left: 53,
        right: [
          [65, 1],
          [60, 1],
          [65, 1],
          [64, 1],
        ],
      },
      {
        left: 48,
        right: [
          [67, 1],
          [64, 1],
          [60, 2],
        ],
      },
      {
        left: 55,
        right: [
          [62, 1],
          [67, 1],
          [62, 2],
        ],
      },
      {
        left: 48,
        right: [
          [60, 1],
          [64, 1],
          [67, 1],
          [64, 1],
        ],
      },
      {
        left: 53,
        right: [
          [65, 2],
          [60, 1],
          [65, 1],
        ],
      },
      {
        left: 55,
        right: [
          [67, 1],
          [65, 1],
          [64, 1],
          [62, 1],
        ],
      },
      { left: 48, right: [[60, 4]] },
    ],
  },
  'last-train': {
    title: 'Last Train',
    mood: 'Energetic',
    genre: 'Pop',
    level: 'Improver',
    skill: 'Moving bass',
    tip: 'Change the bass on beats one and three. Keep the tune steady above it.',
    focus: 'rhythm',
    skills: ['keys', 'rhythm', 'chords', 'touch'],
    meter: 4,
    tempo: 84,
    titles: ['All aboard', 'Open track', 'City lights', 'Arrivals'],
    bars: [
      {
        left: [48, 55],
        right: [
          [64, 1],
          [64, 1],
          [67, 2],
        ],
      },
      {
        left: [53, 48],
        right: [
          [65, 1],
          [64, 1],
          [60, 1],
          [64, 1],
        ],
      },
      {
        left: [50, 53],
        right: [
          [62, 1],
          [62, 1],
          [65, 2],
        ],
      },
      {
        left: [55, 50],
        right: [
          [67, 2],
          [65, 1],
          [62, 1],
        ],
      },
      {
        left: [48, 55],
        right: [
          [64, 1],
          [64, 1],
          [67, 1],
          [64, 1],
        ],
      },
      {
        left: [53, 48],
        right: [
          [65, 2],
          [60, 1],
          [64, 1],
        ],
      },
      {
        left: [50, 55],
        right: [
          [65, 1],
          [64, 1],
          [62, 1],
          [67, 1],
        ],
      },
      { left: 48, right: [[60, 4]] },
    ],
  },
  'after-hours': {
    title: 'After Hours',
    mood: 'Moody',
    genre: 'Jazz',
    level: 'Intermediate',
    skill: 'Offbeat melody',
    tip: 'Count “one and two and”. Play the short notes between clicks, with your middle finger on D♯.',
    focus: 'rhythm',
    skills: ['keys', 'rhythm', 'ear', 'touch'],
    meter: 4,
    tempo: 72,
    titles: ['Blue neon', 'Side street', 'Night shift', 'Closing time'],
    bars: [
      {
        left: 48,
        right: [
          [60, 1.5],
          [63, 0.5],
          [67, 1.5],
          [65, 0.5],
        ],
      },
      {
        left: 53,
        right: [
          [63, 1],
          [60, 1.5],
          [62, 0.5],
          [63, 1],
        ],
      },
      {
        left: 48,
        right: [
          [67, 1.5],
          [65, 0.5],
          [63, 1],
          [60, 1],
        ],
      },
      {
        left: 55,
        right: [
          [62, 2.5],
          [65, 0.5],
          [67, 1],
        ],
      },
      {
        left: 48,
        right: [
          [60, 1.5],
          [63, 0.5],
          [67, 1.5],
          [65, 0.5],
        ],
      },
      {
        left: 53,
        right: [
          [63, 1],
          [65, 1.5],
          [63, 0.5],
          [60, 1],
        ],
      },
      {
        left: 55,
        right: [
          [62, 1.5],
          [65, 0.5],
          [63, 1.5],
          [62, 0.5],
        ],
      },
      { left: 48, right: [[60, 4]] },
    ],
  },
  ...classical,
  ...starters,
  ...miniatures,
  ...editions,
} satisfies Record<string, Piece>;

export type SongId = keyof typeof catalog | keyof typeof editions;
const lookup: Record<SongId, Piece> = catalog;
export const original: SongId = 'lantern-lake';
export const songIds = Object.keys(catalog) as SongId[];
export function isSong(value: unknown): value is SongId {
  return typeof value === 'string' && Object.hasOwn(catalog, value);
}
export const piece = (id: SongId = original): Piece => lookup[id];
export function seconds(id: SongId) {
  const { meter, bars, tempo } = piece(id);
  return Math.round((meter * bars.length * 60) / tempo);
}
export type Shelf = 'all' | 'classical' | 'mine';
export const shelfUrl = (view: Shelf) =>
  view === 'all' ? '#/songs' : '#/songs?view=' + view;
export const songUrl = (id: SongId, view: Shelf = 'all') =>
  '#/songs?piece=' + id + (view === 'all' ? '' : '&view=' + view);
export const artwork = (id: SongId) =>
  ({
    '--song-art':
      isEdition(id) || Object.hasOwn(miniatures, id)
        ? cover(piece(id))
        : 'url("/' + id + '.svg")',
  }) as import('react').CSSProperties;
