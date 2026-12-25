import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Lesson } from '../curriculum/syllabus.ts';
import { beatLabel, names, type Study } from '../curriculum/patterns.ts';
import {
  build,
  fingerCue,
  turnCue,
  type Family,
  type Hand,
  type Guide,
} from '../technique/music.ts';
import type { Detail } from './lesson.ts';

// Each exercise starts with the move that makes it different from the last.
// Keep the same pitches, spelling and spacing, even in a one-voice reduction.
type Shape =
  'top' | 'bottom' | 'middle' | 'outside' | 'turn' | 'peak' | 'start' | 'join' | 'end';
type Idea = [title: string, action: string, shape?: Shape, length?: number];
export const ideas: Record<string, Idea> = {
  'middle-c': [
    'One key, then release',
    'Find the white key just left of two black keys near the middle. Press with your right thumb, then let it rise.',
    'start',
    1,
  ],
  'four-beats': [
    'Leave room between taps',
    'Count aloud. Let the key come all the way up between numbers.',
    'start',
    3,
  ],
  treble: [
    'Follow the dots',
    'Middle C sits on a short line under the staff. Step up one white key to reach the space above it.',
    'start',
    2,
  ],
  direction: [
    'Sing the distance',
    'Echo these two sounds with your voice first. Is the second higher or lower?',
    'start',
    2,
  ],
  'first-phrase': [
    'Shape an ending',
    'Hum the last three sounds. Lift your hand where you would breathe.',
    'end',
  ],
  'five-fingers': [
    'Make room for finger four',
    'Rest over five white keys. Move through the middle three without shifting your whole hand.',
    'join',
  ],
  bass: [
    'Find a bass landmark',
    'Use the F between the two dots to locate your notes. Trace the direction before you play.',
    'start',
    2,
  ],
  legato: [
    'Pass the sound along',
    'Keep the first key down until the second starts. Let go immediately after the change.',
    'start',
    2,
  ],
  'echo-four': [
    'Remember the shape',
    'Hum the group in one breath. Play back the shape with your hand close to the keys.',
  ],
  landings: [
    'One shared start',
    'Rest on both keys first. Listen for one beginning, then let the upper line move.',
    'start',
    2,
  ],
  triads: [
    'Hear inside a chord',
    'Play the outside notes. Keep the space between them when you add the middle note.',
    'outside',
    1,
  ],
  'first-scale': [
    'Meet the thumb turn',
    'Prepare the next finger while the previous key is down. Move the hand along with it.',
    'turn',
  ],
  waltz: [
    'Make a group of three',
    'Count “one, two, three”. Hear the bass on one and release the chords between two and three.',
  ],
  'paired-clefs': [
    'Trace the lower staff',
    'Play the lower line first. On each beat, look straight up to find its partner.',
    'bottom',
  ],
  'hear-triads': [
    'Follow the middle sound',
    'Sing just the inside note. Hear which way it travels before rebuilding the chord.',
    'middle',
    2,
  ],
  'sharp-scales': [
    'Find the first sharp',
    'Settle on the black key before you connect it to its neighbours. Keep the hand moving forward.',
    'turn',
  ],
  inversions: [
    'Follow the bass',
    'Name the lowest note of each shape. Hear where it moves before putting the chords back.',
    'bottom',
  ],
  'arp-one': [
    'Travel to the octave',
    'Look at the landing before your hand moves. Let each finger go as the next takes over.',
    'peak',
  ],
  offbeat: [
    'Count through the gap',
    'Say “one and two and” evenly. Keep counting even when the keys are silent.',
    'start',
    4,
  ],
  broken: [
    'Pass between hands',
    'Connect the last low note to the first high one. Aim for one continuous line.',
    'join',
  ],
  'flat-scales': [
    'Cross without a bump',
    'Move the hand toward the black keys. Keep the thumb close to its next white key.',
    'turn',
  ],
  parallel: [
    'Separate the turns',
    'First play only the lower line. Notice which finger crosses before adding the octave above.',
    'bottom',
    5,
  ],
  'bass-pattern': [
    'Settle the left hand',
    'Say “low, high, middle, high”. Keep the spacing even when the tune comes back.',
    'bottom',
    4,
  ],
  'bass-by-ear': [
    'Hear the floor move',
    'Hum only the bottom sound of each pair. Keep that line in your ear when you hear both.',
    'bottom',
  ],
  'read-sharps': [
    'Plan the top line',
    'Name each accidental on the upper staff before you play. Keep your eyes ahead of your fingers.',
    'top',
  ],
  minor: [
    'Hear the pull home',
    'Listen to the distance between the last two different pitches. Sing the step into the top note.',
    'peak',
  ],
  'in-motion': [
    'Keep a common note in view',
    'Place both shapes silently. Re-strike the shared note with the moving notes.',
    'start',
    2,
  ],
  contrary: [
    'Follow one voice',
    'Play the low line. Follow the upper line with your eyes and notice where it changes direction.',
    'bottom',
    4,
  ],
  'hearing-changes': [
    'Anchor the harmony',
    'Sing the bass first. Keep listening for it as the upper voices change.',
    'bottom',
  ],
  bursts: [
    'Land on the next beat',
    'Think of four quick notes as a single movement toward the fifth. Release there.',
    'start',
    5,
  ],
  'last-majors': [
    'Find a crossing',
    'Locate the thumb’s white key. Fit the fingers around it before building speed.',
    'turn',
    4,
  ],
  'long-arp': [
    'Cross the octave',
    'Prepare the next position early. Keep the opening of the next octave inside the same pulse.',
    'turn',
    4,
  ],
  'three-two': [
    'Find the shared beat',
    'Tap both hands on one. Fit the other attacks into six equal slots and meet on the next one.',
    'start',
    5,
  ],
  seventh: [
    'Hear the resolution',
    'Play the upper line. Listen to its final step before hearing the complete harmony.',
    'top',
  ],
  jumps: [
    'Look before you move',
    'Let your eyes reach the landing first. Touch it in silence, then play the leap.',
    'join',
    2,
  ],
  diminished: [
    'Map the upper shape',
    'Play only the upper line. Hear the size of each gap as your hand moves through the shape.',
    'top',
    5,
  ],
  'inner-lines': [
    'Bring out the inside voice',
    'Sing this line before playing it. Keep singing when the outer notes return.',
    'middle',
    4,
  ],
  'four-three': [
    'Place the first overlap',
    'Tap a shared downbeat. Feel the close pair of attacks after it before joining the rest.',
    'start',
    4,
  ],
  'harmonic-ear': [
    'Catch a small change',
    'Sing the changing pitch alone. Keep listening for it as the other chord tones return.',
    'top',
  ],
  'triplet-turn': [
    'Turn without waiting',
    'Prepare the first descending note before you reach the top. Keep the spacing equal.',
    'peak',
    4,
  ],
  'double-notes': [
    'Let the upper voice lead',
    'Play the upper line alone. Keep this sound in mind when the lower fingers join it.',
    'top',
    4,
  ],
  'concert-scales': [
    'Even out a crossing',
    'Play across the turn in one gesture. Listen for any delay or extra weight at the thumb.',
    'turn',
    5,
  ],
  'chord-reading': [
    'Frame the harmony',
    'Read bass and soprano together. Keep those two lines in view as you add the middle notes.',
    'outside',
  ],
  memory: [
    'Find a restart point',
    'Sing this short group as a single shape. Look away, picture the first key, then play.',
    'end',
  ],
  'recital-study': [
    'Connect two gestures',
    'Look beyond the change in texture. Arrive at the next group without resetting the beat.',
    'join',
    4,
  ],
};

function scaleDetails(lesson: Lesson, study: Study) {
  const root = study.title.split(' ')[0]!;
  const family: Family | undefined =
    lesson.id === 'minor'
      ? study.title.includes('harmonic')
        ? 'Harmonic minor'
        : 'Natural minor'
      : ['arp-one', 'long-arp'].includes(lesson.id)
        ? study.title.includes('major')
          ? 'Major arpeggio'
          : 'Minor arpeggio'
        : [
              'first-scale',
              'sharp-scales',
              'flat-scales',
              'parallel',
              'last-majors',
              'concert-scales',
            ].includes(lesson.id)
          ? 'Major scale'
          : undefined;
  if (!family) return;
  const hand: Hand =
    study.steps[0]!.keys.length === 2
      ? 'Both'
      : study.title.endsWith('Left')
        ? 'Left'
        : 'Right';
  const pattern = build({
    root,
    family,
    hand,
    octaves: ['long-arp', 'concert-scales', 'last-majors'].includes(lesson.id) ? 2 : 1,
    division: 1,
  });
  if (
    pattern.steps.length !== study.steps.length ||
    pattern.steps.some((s, i) => s.keys.join() !== study.steps[i]!.keys.join())
  )
    return;
  return pattern;
}
export type TeachingDetail = Detail & { digits?: Guide };
export function studyDetails(lesson: Lesson, study: Study): TeachingDetail[] {
  const exercise = scaleDetails(lesson, study);
  const basic = [
    'middle-c',
    'four-beats',
    'treble',
    'first-phrase',
    'five-fingers',
    'bass',
    'legato',
    'direction',
    'echo-four',
    'landings',
    'paired-clefs',
  ].includes(lesson.id);
  return study.steps.map(({ keys, at }, i) => {
    let digits = exercise?.fingers[i];
    if (basic) {
      const right = keys.find((k) => k >= 60);
      const left = keys.find((k) => k < 60);
      const r = right === undefined ? -1 : [60, 62, 64, 65, 67].indexOf(right);
      const l = left === undefined ? -1 : [55, 53, 52, 50, 48].indexOf(left);
      if (r >= 0 || l >= 0)
        digits = {
          right: r >= 0 ? String(r + 1) : undefined,
          left: l >= 0 ? String(l + 1) : undefined,
        };
    }
    if (lesson.id === 'triads') digits = { right: '135' };
    return {
      digits,
      finger: digits && fingerCue(digits),
      hint: exercise && turnCue(exercise, i),
      label: study.bpm ? beatLabel(at, study.meter) : undefined,
    };
  });
}

// Keep the spoken instruction tied to this variation. In particular, the
// starting finger, voice and rhythm can change within a single lesson.
export function studyCue(l: Lesson, index: number) {
  if (l.id === 'middle-c')
    return index
      ? 'Start on E with your middle finger. Walk down to your thumb and back up.'
      : 'Rest your right thumb, index and middle fingers on C, D and E. Give each key its own finger.';
  if (l.id === 'four-beats' && index)
    return 'Tap C twice with your thumb. Change to E on three, keeping the same space between taps.';
  if (l.id === 'first-scale')
    return index
      ? 'Left little finger on C. After your thumb plays G, carry your middle finger over to A.'
      : 'Play C, D and E with fingers 1, 2 and 3. Slide your thumb under to reach F.';
  if (l.id === 'landings' && index)
    return 'Start with your left little finger on C and your right middle finger on E. Land your left thumb and right little finger together at the next pair.';
  if (l.id === 'seventh' && !index)
    return 'Track the lowest note as it moves to the top. Keep the other three pitches in place.';
  if (l.id === 'triplet-turn' && index)
    return 'Group the descending line in threes. Keep the same pulse as the distances between keys change.';
  return l.cue;
}

export function preparation(l: Lesson, index: number, source: Study) {
  const [name, cue, shape = 'start', length = 3] = ideas[l.id]!;
  let title = name,
    action = cue,
    size = length;
  const steps = source.steps;
  const details = studyDetails(l, source);
  const setup = l.id === 'middle-c' && index === 0;
  if (l.id === 'middle-c' && index > 0) {
    title = 'Start with a different finger';
    action =
      'Keep your thumb over middle C. Find E with your middle finger and walk back down.';
    size = 3;
  }
  if (l.id === 'four-beats' && index)
    action = 'Count to three. Change fingers on three without speeding up.';
  if (l.id === 'treble' && index)
    action =
      'Start on the bottom line. Skip over the space to the short line below the staff.';
  if (l.id === 'seventh') {
    title = index ? 'Find the last two chords' : 'Follow the top note';
    action = index
      ? 'Sing the top note as the harmony changes underneath it.'
      : 'Hear the top note rise each time a new chord shape takes over.';
    size = 4;
  }
  if (l.id === 'triplet-turn' && index) {
    title = 'Group the descent';
    action =
      'Count in threes. Aim the first three sounds towards the fourth, with no pause.';
  }
  if (l.id === 'offbeat' && index) {
    title = 'Share a beat';
    action =
      'Say “one and two and”. Play the left hand on the numbers and the right hand on “and”.';
  }
  let from = 0;
  if (shape === 'end') from = steps.length - size;
  if (shape === 'peak') {
    const high = Math.max(...steps.map((s) => s.keys.at(-1)!));
    from = steps.findIndex((s) => s.keys.at(-1) === high) - 1;
  }
  if (shape === 'join')
    from = l.id === 'recital-study' ? Math.round(steps.length / 8) * 4 - 1 : 1;
  if (shape === 'turn') {
    const point =
      l.id === 'sharp-scales'
        ? steps.findIndex((s) => names(s.keys, source).includes('♯'))
        : details.findIndex((d) => d.hint);
    from = point > 0 ? point - 1 : 2;
  }
  from = Math.max(0, Math.min(from, steps.length - size));
  const slice = steps.slice(from, from + size);
  const sample = slice.map(({ at, keys }) => {
    const last = keys.length - 1;
    const part =
      shape === 'top'
        ? [keys[last]!]
        : shape === 'bottom'
          ? [keys[0]!]
          : shape === 'middle'
            ? [keys[Math.floor(keys.length / 2)]!]
            : shape === 'outside' && keys.length > 2
              ? [keys[0]!, keys[last]!]
              : keys;
    return { at: at - slice[0]!.at, keys: part };
  });
  const hints = sample.map((s, i) => {
    const detail = details[from + i]!;
    if (s.keys.length === slice[i]!.keys.length) return detail;
    const digits: Guide | undefined =
      shape === 'bottom' && detail.digits?.left
        ? { left: detail.digits.left }
        : l.id === 'triads'
          ? { right: '15' }
          : undefined;
    return { digits, finger: digits && fingerCue(digits) };
  });
  const beats = Math.ceil((steps[from + size]?.at ?? source.beats) - slice[0]!.at);
  const study: Study = { ...source, title, steps: sample, beats };
  return { study, action, details: hints, setup, from };
}

export function nextTempo(target: number, bpm: number) {
  return Math.min(target, bpm + Math.max(4, Math.round(target * 0.12)));
}
export function startingTempo(
  study: Study,
  previous?: Pick<StudyAttempt, 'result' | 'bpm'> & Partial<Pick<StudyAttempt, 'mode'>>
) {
  const target = study.bpm;
  if (!target) return 68;
  const previousSpeed = Math.min(target, Math.max(24, previous?.bpm ?? target));
  if (previous?.result === 'pass') return target;
  if (previous?.result === 'retry')
    return Math.min(
      previousSpeed,
      Math.max(24, Math.round(target * 0.55), Math.round(previousSpeed * 0.82))
    );
  if (previous?.mode === 'timed' && previous.result === 'practice')
    return nextTempo(target, previousSpeed);
  if (previous?.bpm) return previousSpeed;
  const quick = study.steps.some(
    (s, i) => i && ((s.at - study.steps[i - 1]!.at) * 60000) / target < 490
  );
  return quick ? Math.max(24, Math.round(target * 0.76)) : target;
}

export const bridge: Record<string, string> = {
  notes: 'Start with one key. Once you can find it and let it go, add two neighbours.',
  hands:
    'Keep the three notes you know. Add fingers four and five, then try the same movement with the left hand.',
  shapes:
    'Your five fingers already know these keys. Hold the outside two together, then add the middle note.',
  patterns:
    'Keep the thumb turn you learned in C. Find the black key in G before you try the whole scale.',
  independence:
    'Take the crossings you know and try them in a flat key. Learn each hand’s turn before combining them.',
  fluency:
    'Use your familiar scale shape. Listen for the one step that changes when you raise the seventh.',
  control:
    'Take one crossing from the long run. Keep it even before you build speed or extend the distance.',
  interpretation:
    'Turn the chord shapes you know into a moving line. Find each octave before playing through the whole pattern.',
  virtuoso:
    'Follow the top line as you did with the inner voice. Add a second note below each sound and keep the melody clear.',
};
