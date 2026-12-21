import type { ClipNote } from '../audio/index.ts';
import type { Entry } from '../portfolio/model.ts';
import type { SessionRow } from '../store/types.ts';
import { examAttempts, paperNames } from './plan.ts';

// The keyboard sends one fixed velocity, so nobody can hear dynamics in these
// takes. The rubric leaves loudness out and says so to the teacher.
export const criteria = [
  {
    id: 'rhythm',
    title: 'Pulse & rhythm',
    levels: [
      'The beat gets lost in places',
      'Steady with small hesitations',
      'Steady all the way through',
      'Steady, and it breathes where the music asks',
    ],
  },
  {
    id: 'fluency',
    title: 'Notes & fluency',
    levels: [
      'Stops to find notes',
      'Mostly right, with a few restarts',
      'Secure notes, quick recoveries',
      'Secure at a performing tempo',
    ],
  },
  {
    id: 'touch',
    title: 'Touch & articulation',
    levels: [
      'Gaps or blurs between most notes',
      'Some joined lines, some uneven',
      'Clear difference between joined and short',
      'Articulation chosen for each phrase',
    ],
  },
  {
    id: 'phrasing',
    title: 'Phrasing & timing',
    levels: [
      'Note by note',
      'Some lines have a direction',
      'Phrases arrive and end clearly',
      'Shaped across whole sections',
    ],
  },
  {
    id: 'style',
    title: 'Style & character',
    levels: [
      'Not yet recognisable',
      'Fits the piece in places',
      'Suits the composer and the dance or song',
      'A convincing point of view',
    ],
  },
  {
    id: 'ease',
    title: 'Posture & ease',
    levels: [
      'Visible tension',
      'Relaxed in easier passages',
      'Free movement most of the time',
      'Free and economical throughout',
    ],
  },
] as const;
export type Criterion = (typeof criteria)[number]['id'];
export type Mark = 1 | 2 | 3 | 4;

export interface TeacherReview {
  id: string;
  ts: number;
  by: string;
  marks: Partial<Record<Criterion, Mark>>;
  strength: string;
  next: string;
  /** The take the next step refers to, if there is one. */
  entry?: string;
}
export interface ReviewState {
  reviews?: TeacherReview[];
}

export interface Shared {
  id: string;
  ts: number;
  title: string;
  detail: string;
  notes: ClipNote[];
}
/** Takes worth sending. Newest first, exam passages included. */
export function shareable(
  entries: readonly Entry[],
  rows: readonly SessionRow[],
  now: number
): Shared[] {
  const own = entries
    // Musicality versions are reshaped by settings, so they aren't a take.
    .filter(
      (e) => e.source === 'midi' && e.kind !== 'musicality' && e.take.notes.length >= 4
    )
    .map((e) => ({
      id: e.id,
      ts: e.ts,
      title: e.title,
      detail: e.subtitle + (e.bpm && e.timed ? ' · ' + e.bpm + ' bpm' : ''),
      notes: e.take.notes,
    }));
  const exams = examAttempts(rows, now).flatMap((a) =>
    a.exam.take && a.exam.paper !== 'ear'
      ? [
          {
            id: 'exam-' + a.ts,
            ts: a.ts,
            title: a.exam.title,
            detail:
              'Exam · ' +
              paperNames[a.exam.paper] +
              (a.bpm ? ' · ' + a.bpm + ' bpm' : ''),
            notes: a.exam.take.notes,
          },
        ]
      : []
  );
  return [...own, ...exams].sort((a, b) => b.ts - a.ts);
}

const PREFIX = 'LP1.';
const LONGEST = 1200;
export type Answer = Omit<TeacherReview, 'id' | 'ts'>;
export function encodeAnswer(answer: Answer) {
  const bytes = new TextEncoder().encode(JSON.stringify(answer));
  return PREFIX + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
}
/** Feedback comes back as pasted text, so trust nothing about its shape. */
export function decodeAnswer(text: string): Answer | undefined {
  const code = text.match(/LP1\.([A-Za-z0-9+/=\s]+)/)?.[1]?.replace(/\s/g, '');
  if (!code || code.length > 20000) return;
  let raw: unknown;
  try {
    const bytes = Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
    raw = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return;
  }
  if (typeof raw !== 'object' || raw === null) return;
  const data = raw as Record<string, unknown>;
  const text_ = (value: unknown) =>
    typeof value === 'string' ? value.trim().slice(0, LONGEST) : '';
  const given = (
    typeof data.marks === 'object' && data.marks !== null ? data.marks : {}
  ) as Record<string, unknown>;
  const marks: Answer['marks'] = {};
  for (const { id } of criteria) {
    const mark = given[id];
    if (mark === 1 || mark === 2 || mark === 3 || mark === 4) marks[id] = mark;
  }
  const answer: Answer = {
    by: text_(data.by).slice(0, 80),
    marks,
    strength: text_(data.strength),
    next: text_(data.next),
    entry: text_(data.entry).slice(0, 120) || undefined,
  };
  return Object.keys(marks).length || answer.next || answer.strength ? answer : undefined;
}

/** The criterion a teacher marked lowest most recently. Ties keep rubric order. */
export function reviewFocus(reviews: readonly TeacherReview[] | undefined, now: number) {
  const latest = reviews
    ?.filter((r) => r.ts <= now)
    .toSorted((a, b) => b.ts - a.ts)
    .find((r) => Object.keys(r.marks).length);
  if (!latest) return;
  const lowest = criteria
    .filter((c) => (latest.marks[c.id] ?? 4) < 3)
    .toSorted((a, b) => latest.marks[a.id]! - latest.marks[b.id]!)[0];
  return lowest && { review: latest, criterion: lowest, mark: latest.marks[lowest.id]! };
}
export const practiceFor: Record<Criterion, { title: string; href: string }> = {
  rhythm: { title: 'Pulse studies', href: '#/reading' },
  fluency: { title: 'Bar practice in your piece', href: '#/songs' },
  touch: { title: 'Connection & release', href: '#/technique?lesson=join' },
  phrasing: { title: 'Phrasing studies', href: '#/musicality' },
  style: { title: 'Concert artistry', href: '#/musicality?artistry' },
  ease: { title: 'Movement coach', href: '#/technique?movement' },
};
