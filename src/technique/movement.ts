import type { Check } from '../coaching/review.ts';
import { reviewPlan } from '../coaching/review.ts';
import { daysBetween } from '../store/weeks.ts';
import type { Ease } from './plan.ts';
import type { Lesson } from './course.ts';

export const areas = ['Shoulders', 'Back', 'Forearm', 'Wrist', 'Fingers'] as const;
export type Area = (typeof areas)[number];
export type Feel = Area | 'At ease';
export type MovementEntry = Check & { before: Feel; after: Ease; area?: Area };
type Focus =
  | 'feet'
  | 'reach'
  | 'level'
  | 'shoulder'
  | 'release'
  | 'breath'
  | 'follow'
  | 'turn'
  | 'float'
  | 'pause'
  | 'carry'
  | 'return';
export type Movement = {
  id: Focus;
  group: string;
  title: string;
  spot: Area;
  notice: string;
  tryIt: string;
  check: string;
  reset: string;
  drill: string;
  count: number;
};
const setup = 'Posture',
  ease = 'Relaxation',
  wrist = 'Wrist movement',
  attention = 'Tension awareness';
export const movements: Movement[] = [
  {
    id: 'feet',
    group: setup,
    title: 'Find your support',
    spot: 'Back',
    notice:
      'Face the middle of the keyboard. Feel both feet supported on the floor or a footrest. Let the seat take your weight.',
    tryIt:
      'Set your right thumb on middle C. Play once and let go. Notice whether your feet or back brace for that one sound.',
    check: 'Could you release the key and stay balanced without leaning on the piano?',
    reset:
      'Rest your hands in your lap. Check that both feet feel supported before reaching again.',
    drill: 'first-touch',
    count: 1,
  },
  {
    id: 'reach',
    group: setup,
    title: 'Leave room for the elbows',
    spot: 'Shoulders',
    notice:
      'Rest both hands over the middle keys. Leave enough space between you and the keyboard for the elbows to move.',
    tryIt:
      'Play C, D, E slowly with your right hand. Notice if you lean forward to reach E or pull the elbows behind you.',
    check: 'Could you stay centred and let your arm move freely?',
    reset:
      'With hands off the keys, adjust the distance a little. Ask someone to check your reach from the side.',
    drill: 'walking',
    count: 3,
  },
  {
    id: 'level',
    group: setup,
    title: 'Find a comfortable height',
    spot: 'Wrist',
    notice:
      'Seen from the side, aim for elbows near key height. Let the wrist continue the line of the forearm.',
    tryIt:
      'Touch the white key just below middle C with your left thumb. Play B once, return the key and rest.',
    check:
      'Could your hand meet the key without lifting the shoulder or holding the wrist up?',
    reset:
      'Release the keys. Check the seat height and foot support together. Use a side view or ask a teacher.',
    drill: 'left-thumb',
    count: 1,
  },
  {
    id: 'shoulder',
    group: ease,
    title: 'Let the shoulders settle',
    spot: 'Shoulders',
    notice:
      'With hands in your lap, notice where your shoulders settle. Keep breathing as you bring one hand to the keys.',
    tryIt:
      'Play one middle C. Return the hand to your lap. Compare your shoulders before, during and after the sound.',
    check: 'Did the shoulders stay as easy at the keys as in your lap?',
    reset:
      'Take the hand away. Try a silent approach another time and stop before the shoulder starts to lift.',
    drill: 'first-touch',
    count: 1,
  },
  {
    id: 'release',
    group: ease,
    title: 'Let the key come back',
    spot: 'Fingers',
    notice:
      'Find the surface of a key with a gently curved fingertip. Notice the fingers that are waiting.',
    tryIt:
      'Play C, then D with the right hand. Let the first key rise and notice whether you keep pressing after the sound starts.',
    check: 'Could you release each key without clenching the other fingers?',
    reset:
      'Rest the whole hand. Next time, listen to one key returning before adding a second.',
    drill: 'bounce',
    count: 2,
  },
  {
    id: 'breath',
    group: ease,
    title: 'Breathe through a phrase',
    spot: 'Shoulders',
    notice:
      'Hum three neighbouring notes at an easy pace. Notice how little effort you need to begin.',
    tryIt:
      'Play C, D, E and back on one gentle line. Breathe normally throughout. Let the ending be a real rest.',
    check: 'Did your breathing continue as the line changed direction?',
    reset:
      'Leave the keys and hum only the first two notes. Come back when that feels easy.',
    drill: 'walking',
    count: 5,
  },
  {
    id: 'follow',
    group: wrist,
    title: 'Follow the hand sideways',
    spot: 'Wrist',
    notice:
      'Let the hand and forearm travel together. Keep the wrist comfortable and mobile as you approach the next keys.',
    tryIt:
      'Play D and E with 2 and 3. Carry the hand a little to the right so the thumb can reach F. Pause on F.',
    check: 'Did your wrist follow the shift without a sideways kink?',
    reset:
      'Find F with the thumb by itself. Next time, bring the arm along from just one note away.',
    drill: 'pass',
    count: 3,
  },
  {
    id: 'turn',
    group: wrist,
    title: 'Share a small turn',
    spot: 'Forearm',
    notice:
      'Find E and the neighbouring black key D♯. Let the forearm share a tiny turning motion. Keep the wrist free.',
    tryIt:
      'Try just E, D♯, E from Für Elise. Keep the fingers close and stop after the third note. A tiny movement is enough.',
    check: 'Could you stop at either note without twisting or gripping?',
    reset:
      'Rest. Next time use one comfortable finger per key and ask a teacher to watch the turn.',
    drill: 'elise',
    count: 3,
  },
  {
    id: 'float',
    group: wrist,
    title: 'Release at the phrase end',
    spot: 'Wrist',
    notice:
      'Feel the contact of the fingertips with the keys. Imagine the whole hand leaving together at a comma in the music.',
    tryIt:
      'Play C, D and E with short releases. On E, allow the wrist and arm to follow the release. Keep the movement small.',
    check: 'Could the last key come up freely without a forced wrist flick?',
    reset:
      'Return to one note and a natural release. Let the key rise before you take your hand away.',
    drill: 'bounce',
    count: 3,
  },
  {
    id: 'pause',
    group: attention,
    title: 'Catch the first sign of effort',
    spot: 'Fingers',
    notice:
      'Notice your fingertips, forearm and shoulders before the first note. Pick one place to check again.',
    tryIt:
      'Play three low As with the left hand. Let each key return. Pause and notice any gripping before repeating.',
    check: 'Was the last A as easy to release as the first?',
    reset:
      'Leave the keys. Next time stop after the first A and check that the other fingers are quiet.',
    drill: 'repeat',
    count: 3,
  },
  {
    id: 'carry',
    group: attention,
    title: 'Travel without holding a stretch',
    spot: 'Forearm',
    notice:
      'Find the destination first. Imagine releasing the low note and moving the whole hand to the next key.',
    tryIt:
      'Play C3, let go, then move the left hand to middle C. Take all the time you need. Touch the landing before sounding it.',
    check: 'Could the hand close naturally as it travelled between the keys?',
    reset:
      'Leave the wide leap for later. Try the two positions separately, with the hand resting in between.',
    drill: 'jump',
    count: 2,
  },
  {
    id: 'return',
    group: attention,
    title: 'Keep ease through a difficult join',
    spot: 'Back',
    notice:
      'Find a point in the phrase where your body starts to prepare for a challenge. Notice your breathing there.',
    tryIt:
      'Play A, C, E, then move to the higher A. Stop there and rest. Try this same pause before a difficult join in your piece.',
    check: 'Could you stop at the join and let go immediately?',
    reset:
      'Rest away from the keyboard. Next time practise the arrival alone before adding the previous note.',
    drill: 'elise-flight',
    count: 4,
  },
];
export const movementUrl = (id: string) =>
  '#/technique?movement=' + encodeURIComponent(id);
export function movementPlan(log: MovementEntry[] | undefined, now: number) {
  const plan = reviewPlan(movements, log, now);
  const stop =
    log?.some((e) => e.ts <= now && e.after === 'stop' && daysBetween(e.ts, now) === 0) ??
    false;
  return { ...plan, stop };
}
export function forLesson(l: Lesson) {
  const drill = movements.find((m) => m.drill === l.id);
  if (drill) return drill;
  const group = l.studio?.unit.prepare;
  const goal =
    group === 'jump' || group === 'alternating'
      ? 'carry'
      : group === 'change-finger' || group === 'invert' || group === 'thirds'
        ? 'pause'
        : l.chapter >= 6
          ? 'return'
          : l.chapter >= 3 || l.options
            ? 'follow'
            : 'release';
  return movements.find((m) => m.id === goal)!;
}
export const resetFor: Record<Area, string> = {
  Shoulders:
    'Take your hands off the keys. Let the arms rest in your lap and notice your breathing.',
  Back: 'Rest your hands. Check your support and distance from the piano before you reach again.',
  Forearm:
    'Rest the whole arm. When comfortable, try travelling to the destination silently.',
  Wrist:
    'Let the hand rest. Recheck your seat height and ask someone to watch the wrist from the side.',
  Fingers:
    'Take your fingers off the keys. Next time start with just one sound and a complete release.',
};
