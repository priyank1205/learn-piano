import { noteNameOf } from '../../theory.ts';
import type { Attack } from './music.ts';
import type { CourseId } from './plan.ts';

const opening = [
  'Rock between E5 and D♯5 with your little and ring fingers. Bring your index finger down to B4.',
  'Land on A4 with your thumb. Shift left to reach middle C, then climb back to A.',
  'Start B4 with your little finger. Move your thumb to E4 and climb through G♯4.',
  'Land on C5. Find E4 with your thumb, then move up an octave for the turn.',
  'Keep the five alternating notes even, then step down from D5 to C5.',
  'After A4, move down to middle C and climb through E4.',
  'Listen for the change. This time you go from E4 up to C5, then step back to B4.',
  'Let the last A settle. Leave space for the pickup into the repeat.',
];
export function guidance(id: CourseId, step: Attack, sectionCue: string) {
  const { bar, beat, left, right } = step;
  if (beat < 0) {
    if (id === 'fur-elise')
      return beat === -1
        ? 'Start with your right little finger on E5. The next key is the black one just below it.'
        : 'Use your ring finger. Return to E5 on beat one.';
    return 'Play the two Bs before the first downbeat. Move your hand up an octave.';
  }
  if (id === 'fur-elise') {
    if (left.length) {
      if (bar >= 81 && bar < 99)
        return 'Keep the low notes evenly spaced. Let each key rise before playing it again.';
      if ([2, 4, 6, 8, 10, 12, 14, 16].includes(bar))
        return 'Play A2, E3, A3 with left fingers 5, 2, 1. Release before the right hand answers.';
      if ([3, 7, 11, 15].includes(bar))
        return 'Start low on E2. Move up to E3, then finish on the black G♯3.';
      if (bar >= 99 && bar <= 103)
        return 'Place the A minor chord as one shape. Leave room for the right hand to climb.';
      if (left[0]! >= 64 && left.length === 1)
        return 'Bring the left hand above middle C for the echo. Release before the right hand takes over.';
    }
    if (right.length && bar <= 16) {
      if (bar === 16)
        return 'Continue from A through B, C and D. Prepare for E5 at the next downbeat.';
      return opening[(bar - 1) % 8]!;
    }
  }
  if (left.length && !right.length) {
    if (id === 'prelude-in-c' && bar <= 4)
      return 'Keep the lower note down while you add the second note. Let both ring for the rest of the pair of beats.';
    if (id === 'gymnopedie')
      return 'Play the bass on beat one. Move up for the chord when it belongs to this hand.';
    if (id === 'prelude-in-e-minor')
      return 'Use small movements for the repeated chords. Listen for the one note that changes.';
    if (id === 'arabesque' && bar <= 2)
      return 'Let the keys rise between these opening chords. Count one, two.';
    return (
      'Play ' +
      noteNameOf(left[0]!) +
      ' with your left hand. Follow the lower row and listen for the gaps.'
    );
  }
  if (id === 'prelude-in-c' && bar <= 4)
    return 'Play the three upper notes twice. Start slowly and give each note the same space.';
  if (id === 'gymnopedie' && bar <= 4)
    return 'Place the three notes together on beat two. Hold through beat three.';
  return sectionCue;
}
