import { piece } from '../song/catalog.ts';
import { evidence, masteryPlan, reviewLabel, taskTitle } from '../song/mastery.ts';
import { dayStart, weekStart, DAY_MS, counts } from '../store/weeks.ts';
import type { SessionRow, RepRow } from '../store/types.ts';
import { type Focus, type Take, accompaniment, demonstration } from '../daily/music.ts';
import { decks, fingerprint, freshRun, skills, type FirstRun } from '../first/profile.ts';
import { median } from '../stats.ts';
import { intervalSemitones } from '../theory.ts';
import { count } from '../words.ts';
import { pieceFor, sequence, type Recording } from './plan.ts';
import { studies } from '../daily/etudes.ts';
import type { NodeProgress } from '../schedule/mastery.ts';

export const dateLabel = (ts: number) =>
  new Date(ts).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export function phraseId(row: Recording) {
  return row.etude ?? row.skill + (row.alternate ? '-b' : '-a');
}

export function phraseGroups(rows: readonly Recording[]) {
  const groups = new Map<string, Recording[]>();
  // Newest piece first, earliest recording first within each piece.
  for (const row of rows) {
    const key = phraseId(row);
    const history = groups.get(key) ?? [];
    history.push(row);
    groups.delete(key);
    groups.set(key, history);
  }
  return [...groups.values()].reverse();
}

export interface Reference {
  id: string;
  ts: number;
  label: string;
  take: Take;
}

/** Include only real matches for the selected piece. The first visit can
 * supply both the first ever take and the last take of the previous week. */
export function references(rows: readonly Recording[], now: number): Reference[] {
  const oldest = rows[0];
  const current = rows.at(-1);
  if (!oldest || !current) return [];
  const start = weekStart(now);
  const previous = weekStart(start - DAY_MS);
  const lastWeek = rows.findLast((r) => r.ts >= previous && r.ts < start);
  const options: Reference[] = [];
  function add(row: Recording, take: Take, label: string) {
    if (take === current?.final || options.some((o) => o.take === take)) return;
    options.push({
      id: row.id + (row.first === take ? '-first' : '-last'),
      ts: row.ts,
      take,
      label,
    });
  }
  add(
    oldest,
    oldest.first ?? oldest.final,
    rows.length > 1 ? 'First session' : 'First take'
  );
  if (lastWeek && current.ts >= start) add(lastWeek, lastWeek.final, 'Last week');
  if (current.first) add(current, current.first, 'This session');
  for (const row of [...rows].reverse()) {
    if (row !== current) add(row, row.final, 'Earlier session');
  }
  return options;
}

export interface Story {
  headline: string;
  detail: string;
}

/** One final pass per local day, so a long practice night cannot dominate a
 * weekly comparison. Match both the phrase and the use of visual guides. */
function dailyTimes(rows: Recording[], from: number, to: number, guided: boolean) {
  const days = new Map<number, number>();
  for (const { ts, latest } of rows) {
    if (
      ts < from ||
      ts >= to ||
      !latest ||
      latest.assisted !== guided ||
      latest.corrections ||
      latest.spanMs <= 0
    )
      continue;
    days.set(dayStart(ts), latest.spanMs);
  }
  return [...days.values()];
}

export function weekStory(
  rows: Recording[],
  sessions: readonly SessionRow[],
  now: number
): Story {
  const start = weekStart(now);
  const previous = weekStart(start - DAY_MS);
  const week = sessions.filter(
    (r) => counts(r) && r.startTs >= start && r.startTs <= now
  );
  const played = rows.filter((r) => r.ts <= now);
  for (const group of phraseGroups(played)) {
    const { skill, alternate } = group[0]!;
    if (skill !== 'chords' && skill !== 'inversions' && skill !== 'keys') continue;
    for (const guided of [false, true]) {
      const a = dailyTimes(group, previous, start, guided);
      const b = dailyTimes(group, start, now + 1, guided);
      if (a.length < 2 || b.length < 2) continue;
      const early = median(a),
        late = median(b);
      const change = Math.round((100 * (early - late)) / early);
      if (change < 5 || early - late < 150) continue;
      return {
        headline:
          (group[0]!.etude
            ? pieceFor(skill, alternate, group[0]!.etude).title
            : sequence(pieceFor(skill, alternate).cues)) +
          ' took ' +
          change +
          '% less time.',
        detail:
          'Median time from first note to last fell from ' +
          (early / 1000).toFixed(1) +
          's last week to ' +
          (late / 1000).toFixed(1) +
          's this week. Clean final takes ' +
          (guided ? 'with' : 'without') +
          ' key guides.',
      };
    }
  }
  const achievement = week.map(evidence).findLast((work) => work?.passed);
  if (achievement) {
    const path = masteryPlan(sessions, now, achievement.song);
    const title = piece(achievement.song).title;
    const headline =
      achievement.kind === 'Connect'
        ? 'You linked phrases ' +
          achievement.phrase +
          ' and ' +
          (achievement.phrase + 1) +
          '.'
        : achievement.kind === 'Remember'
          ? 'You remembered “' + taskTitle(achievement) + '”.'
          : achievement.kind === 'Polish'
            ? 'You held the bass and kept time.'
            : 'You played ' + title + ' from memory.';
    const detail =
      path.resting && path.due
        ? reviewLabel(path.due, now) + ' for a fresh memory check.'
        : 'Next in ' + title + ' · ' + path.task.kind + ' · ' + taskTitle(path.task);
    return { headline, detail };
  }
  const recalled = week.findLast((r) => r.daily?.recall?.outcome === 'independent')?.daily
    ?.recall;
  if (recalled) {
    if (recalled.song)
      return {
        headline: 'You remembered the melody.',
        detail:
          'You played a passage from “' +
          recalled.song +
          '” without key guides or extra notes.',
      };
    const phrase = pieceFor(recalled.skill, recalled.alternate, recalled.etude);
    return {
      headline: 'You remembered the opening without key guides.',
      detail:
        'You came back to “' +
        phrase.title +
        '” and played the opening without a hint or an extra note.',
    };
  }
  const latest = played.findLast((r) => r.ts >= start);
  if (latest) {
    const name = pieceFor(latest.skill, latest.alternate, latest.etude).title;
    const previousTake = played.findLast(
      (r) => r.ts < start && r.ts >= previous && phraseId(r) === phraseId(latest)
    );
    if (
      previousTake &&
      !latest.final.assisted &&
      previousTake.final.assisted &&
      !latest.final.corrections
    ) {
      return {
        headline: 'You played without the key guides.',
        detail:
          'Last week you used the guides for “' +
          name +
          '”. This week you played the same phrase without them.',
      };
    }
    const days = new Set(
      played
        .filter((r) => r.ts >= start && phraseId(r) === phraseId(latest))
        .map((r) => dayStart(r.ts))
    );
    if (days.size > 1)
      return {
        headline: 'You revisited “' + name + '”.',
        detail:
          'You played it on ' +
          count(days.size, 'different day') +
          ' this week. Listen to how the change feels now.',
      };
    return {
      headline: 'You played “' + name + '”.',
      detail: latest.final.corrections
        ? 'Listen back and take one change at a time.'
        : 'You reached the end without an extra note' +
          (latest.final.assisted ? '.' : ' or key guides.'),
    };
  }
  const reps = week.reduce((n, r) => n + r.reps, 0);
  if (reps)
    return {
      headline: 'You answered ' + count(reps, 'prompt') + '.',
      detail: 'Try a guided phrase to hear how your playing changes over time.',
    };
  if (week.length)
    return {
      headline: 'You made time to play.',
      detail: 'Finish a phrase in Focus to keep your first recording here.',
    };
  if (played.length)
    return {
      headline: 'Welcome back to the keys.',
      detail: 'Your recordings are here whenever you want to pick up the piano again.',
    };
  return {
    headline: 'Start with one phrase.',
    detail: 'Finish a phrase with your MIDI keyboard to hear your progress here.',
  };
}

export function skillMap(
  profile: FirstRun | undefined,
  reps: readonly RepRow[],
  rows: Recording[],
  progress: ReadonlyMap<string, NodeProgress>,
  focus: Focus
) {
  const levels = fingerprint(profile ?? { ...freshRun(), measuredAt: 0 }, reps);
  return (Object.keys(decks) as Focus[])
    .map((skill) => {
      const node = progress.get(decks[skill])!;
      const level = levels[skill];
      const plays = rows.filter((row) => row.skill === skill);
      const latest = plays.at(-1);
      const unaided = new Set(
        plays
          .filter((row) => !row.final.assisted && row.final.corrections === 0)
          .map((row) => dayStart(row.ts))
      );
      const settled = !node.decayed && (node.complete || level === 'Fluent');
      const status = settled
        ? 'Fluent'
        : node.decayed
          ? 'Revisit'
          : level === 'Strong'
            ? 'Strong'
            : unaided.size >= 2
              ? 'Played without guides'
              : level || plays.length || node.itemsSeen
                ? 'Developing'
                : skill === focus
                  ? 'Up next'
                  : 'To explore';
      const evidence = latest
        ? count(new Set(plays.map((row) => dayStart(row.ts))).size, 'day') +
          ' of guided practice'
        : node.itemsSeen
          ? count(node.itemsSeen, 'drill item') + ' tried'
          : level
            ? 'From your assessment'
            : pieceFor(skill, false).title;
      return { skill, label: skills[skill], node, status, evidence, latest };
    })
    .sort((a, b) => Number(b.skill === focus) - Number(a.skill === focus));
}

// An original eight-beat example of the musical use of the learner's chords.
// It is always labelled as a demonstration, never a recording of their playing.
export function arrangement(row: Recording) {
  if (row.etude) return null;
  if (row.skill !== 'chords' && row.skill !== 'inversions') return null;
  if (row.final.corrections) return null;
  const cues = pieceFor(row.skill, row.alternate).cues;
  const bpm = 72;
  return [
    ...accompaniment(cues, bpm, 2),
    ...demonstration(cues, bpm / 2).map((note) => ({ ...note, gain: 0.39 })),
    ...cues.flatMap((cue, i) =>
      [1, 2].map((degree, j) => ({
        pitch: cue.keys[degree]! + intervalSemitones('P8'),
        at: ((2 * i + j) * 60) / bpm,
        duration: 0.72,
        gain: 0.68,
      }))
    ),
  ].sort((a, b) => a.at - b.at);
}

export function milestone(group: Recording[]) {
  const row = group.findLast(
    (r) => !r.final.corrections && (r.skill !== 'ear' || !r.final.assisted)
  );
  if (!row) return null;
  const study = row.etude && studies.get(row.etude);
  if (study)
    return {
      heading: study.title,
      detail: study.next,
      label: 'Hear the study',
      notes: demonstration(study.cues, 68),
    };
  const chords = arrangement(row);
  if (chords)
    return {
      heading: 'Three chords, one accompaniment.',
      detail:
        'You played C, A minor and F in a single phrase. Try holding each chord for two beats under a melody.',
      label: 'Hear a melody over these chords',
      notes: chords,
    };
  const { cues } = pieceFor(row.skill, row.alternate);
  const beats = row.skill === 'rhythm' ? 1 : 2;
  const notes = [
    ...accompaniment(cues, 72, beats),
    ...demonstration(cues, 72 / beats),
  ].sort((a, b) => a.at - b.at);
  if (row.skill === 'ear')
    return {
      heading: 'A melody by ear.',
      detail:
        'You echoed the phrase without key guides. Try singing your part over the bass.',
      label: 'Hear it with bass',
      notes,
    };
  if (row.skill === 'rhythm')
    return {
      heading: 'Four taps, one bar.',
      detail: 'You found all four notes. Listen for how each tap fits against the bass.',
      label: 'Hear it with bass',
      notes,
    };
  return {
    heading: 'A four-note melody.',
    detail:
      'You found the notes in order. Listen to how they sound over changing chords.',
    label: 'Hear it with chords',
    notes,
  };
}
