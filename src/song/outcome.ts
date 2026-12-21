import { barOf, type SongPerformance } from './score.ts';
import {
  hiddenStart,
  indexOfStep,
  passingTempo,
  passage,
  wholeRun,
  type Assignment,
  type Attempt,
  type Issue,
} from './mastery.ts';
import { noteNameOf } from '../theory.ts';

/** The sequence grader owns timing and note identity. Check releases
 * separately against the final beat of each written bass note. */
export function outcome(
  task: Assignment,
  result: SongPerformance,
  complete: boolean,
  helped: boolean,
  preview: boolean
): Attempt {
  const steps = passage(task);
  const memory = hiddenStart(task.kind);
  const full = wholeRun(task.kind);
  const { take, timed, onTime } = result;
  let issue = result.issue;
  let trouble = result.trouble;
  if (task.kind === 'Remember' && issue === 'pause') issue = undefined;
  if (preview && issue === 'pause') issue = undefined;
  if (!issue && timed && task.kind === 'Polish') {
    const bass = steps.filter((s) => s.left !== undefined);
    const low = take.notes.filter((n) => bass.some((s) => s.left === n.pitch));
    const cut = bass.findIndex(
      (step, i) => (low[i]?.duration ?? 0) < ((step.leftDuration! - 1) * 60) / task.bpm
    );
    if (cut >= 0 && bass[cut]) {
      issue = 'short';
      trouble = indexOfStep(bass[cut]);
    }
  }
  if (memory && helped) issue = 'help';
  if (!issue && full && timed && task.bpm < passingTempo(task.song)) issue = 'slow';
  const valid = complete && (!timed || (result.correct && onTime === steps.length));
  const passed =
    !!valid &&
    !issue &&
    take.corrections === 0 &&
    (preview || !(full || task.kind === 'Polish') || timed);
  const performance =
    full && complete && !preview ? { ...result, fromMemory: !helped } : undefined;
  return { ...task, passed, helped, trouble, issue, onTime, performance };
}

export function feedback(attempt: Attempt, preview: boolean) {
  const { kind, issue, passed, trouble } = attempt;
  if (passed) {
    if (kind === 'Connect') return 'You carried the melody across the bar line.';
    if (kind === 'Remember') return 'You found every note without looking.';
    if (preview) return 'Every change was there. A MIDI keyboard adds timing feedback.';
    if (kind === 'Polish') return 'You kept the pulse and let the bass notes ring.';
    return 'You played all eight bars in time, with the score hidden.';
  }
  const step = passage(attempt).find((s) => indexOfStep(s) === trouble);
  const where = step ? ' in bar ' + (barOf(step) + 1) : '';
  const advice: Record<Issue, string> = {
    pause: 'There was a longer gap' + where + '. Try the change in one motion.',
    short:
      'Keep ' +
      (step?.left ? noteNameOf(step.left) : 'the bass') +
      ' down into its last beat.',
    early: 'You came in early' + where + '. Let the click lead the next change.',
    late:
      'You landed a little late' + where + '. Get your fingers ready one beat sooner.',
    help: 'You used a clue. Try again with the score hidden.',
    slow:
      'Try the whole song at ' +
      passingTempo(attempt.song) +
      ' bpm or faster when you’re ready.',
    notes: 'Take another look at the change' + where + '. Try it slowly with both hands.',
  };
  return advice[issue ?? 'notes'];
}
