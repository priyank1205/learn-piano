import { store } from '../store/index.ts';
import type { NormalizedEvent } from '../midi.ts';
import { gradeSet } from '../grade/set.ts';
import { timedSpecification } from '../curriculum/check.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { keys, rhythm, beatTopics } from './basics.ts';
import { chords, tonality } from './tonality.ts';
import { harmony } from './harmony.ts';
import { type Check, type Topic, independent, type TheoryState } from './course.ts';
import { studyOf, type Lesson } from './music.ts';

export function build(topic: Topic, v: number): Lesson {
  const { id, chapterIndex } = topic;
  if (beatTopics.includes(id)) return rhythm(id, v);
  if (chapterIndex === 0) return keys(id, v);
  if (chapterIndex === 2) return tonality(id, v);
  if (chapterIndex === 3) return chords(id, v);
  return harmony(id, v);
}

export interface Work {
  source: Check['source'];
  helped: boolean;
  mistakes: number;
  events: NormalizedEvent[];
  started: number;
  ms: number;
}
export function physicalMatch(
  lesson: Pick<Lesson, 'target'>,
  i: number,
  events: NormalizedEvent[],
  id: string
) {
  const study = studyOf([lesson.target[i]!]);
  const spec = timedSpecification(
    study,
    'theory/' + id,
    'music-theory',
    80,
    events[0]!.ts,
    store.settings
  );
  return gradeSet(events, { ...spec, grading: { ...spec.grading, graderId: 'set' } })
    .correct;
}

export async function updateTheory(patch: Partial<TheoryState>) {
  await store.writeSettings({ theory: { ...store.settings.theory, ...patch } });
}

// Concept checks on the screen are real theory practice. They do not
// create piano sessions or any MIDI performance evidence.
export async function keep(
  check: Check,
  work: Work,
  visit?: string,
  write?: import('../daily/lesson.ts').WriteStudy
) {
  if (check.source !== 'midi') {
    await updateTheory({ checks: [...(store.settings.theory?.checks ?? []), check] });
    return visit;
  }
  if (!work.events.some((e) => e.type === 'on')) throw new Error('No keyboard take');
  const guided = check.helped || check.prediction !== 'first';
  const attempt: StudyAttempt = {
    key: 'theory/' + check.id,
    ts: check.ts,
    ms: work.ms,
    mode: guided ? 'guided' : 'independent',
    result: independent(check) ? 'pass' : guided ? 'practice' : 'retry',
    theory: check,
  };
  return write
    ? write(attempt, work.events, work.started)
    : store.saveStudy(attempt, work.events, work.started, visit);
}
