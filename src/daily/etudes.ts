import { names } from '../curriculum/patterns.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { dayStart } from '../store/weeks.ts';
import type { SessionRow } from '../store/types.ts';
import { music, variations, type Cue, type Focus, type Phrase } from './music.ts';

// These are even-pulse reduction exercises, not performances of the score.
// One attack per click lets the pianist prepare a landing before adding speed.
type Pair = {
  source: string;
  skill: Focus;
  title: string;
  tip: string;
  next: string;
  starts?: [number, number];
  studies?: [number, number];
};
const pair = (
  source: string,
  skill: Focus,
  title: string,
  tip: string,
  next: string,
  options?: Pick<Pair, 'starts' | 'studies'>
): Pair => ({ source, skill, title, tip, next, ...options });

const programme: Record<number, Pair[]> = {
  2: [
    pair(
      'landings',
      'rhythm',
      'Land together',
      'Start with both hands. Let the right hand carry on alone.',
      'Keep the first beat steady when the left hand joins.'
    ),
    pair(
      'five-fingers',
      'touch',
      'Five-finger walk',
      'Set one finger over each key. Join each pair of notes.',
      'Try the other hand with the same smooth sound.'
    ),
    pair(
      'echo-four',
      'ear',
      'Sing, then find',
      'Sing the first sound. Echo the little tune with your right hand.',
      'Sing the last note before you play it.'
    ),
  ],
  3: [
    pair(
      'paired-clefs',
      'chords',
      'Two hands, one beat',
      'Find the lower note first. Land both notes on the beat.',
      'Watch whether the hands travel together or apart.'
    ),
    pair(
      'first-scale',
      'keys',
      'Cross the thumb',
      'Play four keys evenly. Prepare the thumb before the turn.',
      'Listen for an accent where the thumb comes through.',
      { studies: [0, 0], starts: [0, 2] }
    ),
    pair(
      'triads',
      'ear',
      'Hear the change',
      'Listen to the middle of each chord. Set all three keys before playing.',
      'Sing the middle note as the chord changes.'
    ),
  ],
  4: [
    pair(
      'inversions',
      'inversions',
      'Turn a triad',
      'Track the lowest note. Move the shape to its next position.',
      'Play the bass notes alone, then add the rest of each shape.'
    ),
    pair(
      'broken',
      'rhythm',
      'Pass the line',
      'Let the left hand begin. Pass the sound to the right without a gap.',
      'Try to hide the hand change from someone listening.'
    ),
    pair(
      'sharp-scales',
      'touch',
      'Cross a black key',
      'Look ahead to the black key. Keep the next thumb landing quiet.',
      'Keep the pulse even as you change key.'
    ),
  ],
  5: [
    pair(
      'bass-pattern',
      'rhythm',
      'Keep the bass moving',
      'Start with the left hand. Keep the bass even as it changes direction.',
      'Keep the bass quiet. Listen for a bump when you return to the low note.'
    ),
    pair(
      'parallel',
      'touch',
      'Match both hands',
      'Move in octaves. Listen for one clear attack on each step.',
      'Check that both thumbs arrive without an accent.'
    ),
    pair(
      'read-sharps',
      'chords',
      'Track two lines',
      'Read the lower note ahead of the upper one. Land them together.',
      'Sing one line while you play the other.'
    ),
  ],
  6: [
    pair(
      'contrary',
      'touch',
      'Shape two voices',
      'Follow the upper voice out and back. Let the bass answer quietly.',
      'Bring out the other hand on your second take.'
    ),
    pair(
      'minor',
      'rhythm',
      'Balance the minor scale',
      'Keep the hands aligned. Listen through the thumb changes.',
      'Play the same group with the left hand leading the sound.'
    ),
    pair(
      'in-motion',
      'inversions',
      'Connect the harmony',
      'Listen for common notes. Move the other fingers together.',
      'Sing the highest voice through the cadence.'
    ),
  ],
  7: [
    pair(
      'jumps',
      'keys',
      'Prepare the leap',
      'Look at the next landing before leaving the bass. Keep your hand loose.',
      'Make the return to the bass as quiet as the leap out.'
    ),
    pair(
      'long-arp',
      'rhythm',
      'Travel in groups',
      'Think in groups of four. Aim for each new position before you move.',
      'Keep the pulse through the change of register.'
    ),
    pair(
      'seventh',
      'inversions',
      'Resolve the seventh',
      'Hear the tension in the seventh. Prepare the bass, then play all the notes together.',
      'Choose one inner voice and sing its route through the chords.'
    ),
  ],
  8: [
    pair(
      'inner-lines',
      'chords',
      'Bring out an inner line',
      'Choose the middle voice. Sing it through the changes before you play.',
      'Record a second reading with the outer voices quieter.'
    ),
    pair(
      'harmonic-ear',
      'ear',
      'Trace the changing voice',
      'Listen for the moving note inside each shape. Keep the other voices soft.',
      'Play the changed notes by themselves, then restore the harmony.'
    ),
    pair(
      'diminished',
      'rhythm',
      'Group the diminished shape',
      'Prepare the next group of four while the first one is still sounding.',
      'Start on the second group without running up to it.'
    ),
  ],
  9: [
    pair(
      'double-notes',
      'touch',
      'Even double notes',
      'Sing the upper line. Bring in the lower finger without breaking the line.',
      'Compare the two releases. Keep the upper voice connected.'
    ),
    pair(
      'chord-reading',
      'chords',
      'Balance four voices',
      'Hear the soprano first. Support it with a quiet, moving bass.',
      'Start at the second group and find the same balance immediately.'
    ),
    pair(
      'concert-scales',
      'rhythm',
      'Carry the pulse across octaves',
      'Think in fours through the crossing. Leave the thumb light.',
      'Start at the crossing and play back into the next group.',
      { studies: [1, 3], starts: [4, 8] }
    ),
  ],
  10: [
    pair(
      'recital-study',
      'rhythm',
      'Shape a concert gesture',
      'Aim through each group toward the next bass change. Keep the top clear.',
      'Play it again with a different high point and compare the two.'
    ),
    pair(
      'chord-reading',
      'inversions',
      'Project the bass line',
      'Enter halfway through the chorale. Set the bass colour before the upper voices.',
      'Restart from the inner voice alone, then restore the chord.',
      { starts: [4, 4] }
    ),
    pair(
      'concert-scales',
      'touch',
      'Disguise the turning point',
      'Start inside the run. Carry the sound across the turn without pushing.',
      'Listen for a change in weight as the direction reverses.',
      { studies: [5, 6], starts: [10, 10] }
    ),
  ],
  11: [
    pair(
      'recital-study',
      'ear',
      'Recover inside a gesture',
      'Hear the next bass and top note in silence. Enter there with no run-up.',
      'Make a second entrance from memory with the same intention.',
      { starts: [8, 4] }
    ),
    pair(
      'inner-lines',
      'chords',
      'Change the listener’s focus',
      'Choose a voice to bring forward. Let the other two stay in the distance.',
      'Switch the leading voice and compare the two takes by ear.'
    ),
    pair(
      'concert-scales',
      'rhythm',
      'Keep the line through a restart',
      'Imagine the beat before the entry. Come in mid-run without accenting it.',
      'Start on the second group and keep the same direction.',
      { studies: [8, 10], starts: [13, 17] }
    ),
  ],
};

export type Etude = Phrase & {
  id: string;
  level: number;
  skill: Focus;
  flat?: boolean;
  spelling?: Record<number, string>;
  full: string;
  other: string;
};
export const studies = new Map<string, Etude>();
const levels = new Map<number, Etude[]>();
const lessons = syllabus.flatMap((s) => s.lessons);
for (const [key, pairs] of Object.entries(programme)) {
  const level = Number(key);
  const all: Etude[] = [];
  for (const p of pairs) {
    const lesson = lessons.find((l) => l.id === p.source)!;
    const versions = [0, 1].map((i) => {
      const index = p.studies?.[i] ?? i;
      const study = lesson.studies[index]!;
      const start = p.starts?.[i] ?? 0;
      const size = level >= 4 && study.steps.length - start >= 8 ? 8 : 4;
      const steps = study.steps.slice(start, start + size);
      const cues = steps.map(({ keys }): Cue => {
        const low = Math.min(...keys);
        // A quiet doubling below the line. No new harmony to learn.
        const root = low < 48 ? low : low - 12;
        return { keys, label: names(keys, study), bass: [root] };
      });
      const id = ['study', level, p.source, index, start, cues.length].join('/');
      return {
        id,
        full: id,
        level,
        skill: p.skill,
        title: p.title + ' · ' + (i ? 'B' : 'A'),
        tip: p.tip,
        next: p.next,
        cues,
        flat:
          study.flat || Object.values(study.spelling ?? {}).some((s) => s.includes('b')),
        spelling: study.spelling,
        other: '',
      };
    });
    for (const [i, v] of versions.entries()) {
      v.other = versions[1 - i]!.id;
      studies.set(v.id, v);
      all.push(v);
      if (v.cues.length > 4)
        for (const half of [0, 1]) {
          const id = v.id + '/' + half;
          studies.set(id, {
            ...v,
            id,
            title: v.title + (half ? ' · Ending' : ' · Opening'),
            cues: v.cues.slice(half * 4, half * 4 + 4),
          });
        }
    }
  }
  levels.set(level, all);
}

// Only stable syllabus coordinates go into backups and bookmarks.
// Original four-note recordings retain their old focus + variation identity.
export function phraseFor(skill: Focus, alternate: boolean, id?: string): Phrase {
  return (id && studies.get(id)) || (alternate ? variations : music)[skill];
}
export type DailyEtude = {
  id: string;
  pace: number;
  reason: string;
  independent: boolean;
  drill: boolean;
};
export function levelName(level: number) {
  return level === 11 ? 'Recital' : level === 10 ? 'Diploma' : 'Stage ' + level;
}

export function chooseEtude(
  level: number,
  rows: readonly SessionRow[],
  now: number,
  gentle: boolean,
  need?: Focus,
  ease = false,
  drill = false
): DailyEtude | undefined {
  const bank = levels.get(level);
  if (!bank) return;
  // Count at most one result per practice day. Visiting the page, skipping,
  // previewing or stepping through a lesson cannot advance the phrase.
  const days = new Map<
    number,
    { study: Etude; clean: boolean; missed: boolean; assisted: boolean; trouble?: number }
  >();
  for (const row of rows) {
    const p = row.daily?.performance;
    const study = p?.etude && studies.get(p.etude);
    if (!study || study.level !== level || row.startTs > now) continue;
    const take = p.latest ?? p.first;
    if (!take?.notes.length) continue;
    days.set(dayStart(row.startTs), {
      study,
      clean: !!p.latest && !take.corrections,
      missed: take.corrections > 0,
      assisted: take.assisted,
      trouble: p.trouble,
    });
  }
  const history = [...days.values()];
  const last = history.at(-1);
  const success = (d: (typeof history)[number]) => d.clean && !d.assisted;
  const wins = history.filter(success);
  const due = last && !success(last);
  const familiar = gentle && (wins.at(-1) ?? last);
  const aligned =
    need &&
    bank.filter(
      (s) => s.skill === need || (s.skill === 'inversions' && need === 'chords')
    );
  const pool = aligned && aligned.length ? aligned : bank;
  const leastPlayed = pool.toSorted(
    (a, b) =>
      wins.findLastIndex((d) => d.study.full === a.id) -
      wins.findLastIndex((d) => d.study.full === b.id)
  )[0]!;
  const expand = last && success(last) && last.study.full !== last.study.id;
  const base = familiar
    ? familiar.study
    : due || expand
      ? studies.get(last.study.full)!
      : leastPlayed;
  const repeated =
    history.length > 1 &&
    history.slice(-2).every((d) => d.missed && d.study.full === base.full);
  const cut = gentle || repeated || (due && last.study.id !== last.study.full);
  const source = familiar || last;
  const half =
    source?.study.id === base.full + '/1' || (source?.trouble ?? 0) >= 4 ? 1 : 0;
  const study = (cut && studies.get(base.full + '/' + half)) || base;
  const independent = !!last && success(last) && !gentle && !ease && !expand;
  const speed = [0, 0, 58, 62, 64, 68, 72, 76, 76, 78, 80, 80][level]!;
  const slower = gentle || due || ease;
  const pace = Math.max(
    44,
    speed +
      (slower
        ? repeated || gentle
          ? -14
          : -8
        : !expand && history.length >= 2 && history.slice(-2).every(success)
          ? 4
          : 0)
  );
  const reason = gentle
    ? 'Ease back in with a short group at a slower pulse.'
    : repeated
      ? 'Two difficult days. Slow down and isolate one group.'
      : due
        ? 'Keep the same notes. Use the lights and a slower beat.'
        : expand
          ? 'That group held without lights. Join the two groups.'
          : ease
            ? 'Leave more time to prepare each change.'
            : independent
              ? 'You finished without lights. Try the next pattern and recall it unaided.'
              : 'One short study from your current level. Take it one change at a time.';
  return { id: study.id, pace, reason, independent, drill: drill && !gentle };
}
