import { afterDays } from '../mastery/proof.ts';
import type { Performance, Selection } from '../portfolio/capture.ts';
import { selectionKey } from '../portfolio/focus.ts';
import { studio } from './course.ts';

// The changed request stays out of the initial brief. The pianist gets to make
// a real first choice before learning what has to survive in a second reading.
export const commissions = [
  {
    title: 'Give a singer an entrance',
    brief:
      'Choose a phrase that comes to rest. A singer needs to hear exactly where to come in after you.',
    aim: 'Which chord feels like home? Where should the singer breathe?',
    first:
      'Sing the entrance once. Record the phrase and leave one beat for that breath.',
    change:
      'The singer now enters on the very next beat. Keep the pulse steady and leave the harmony intact.',
    decide: 'How will you cue the breath without adding time?',
    second:
      'Count through the join. Record the new ending and sing the entrance in time.',
    ask: 'Tap where you would come in. What sound gave you the cue?',
    test: 'Tap along, then sing the entrance. Did you have to guess?',
    repair:
      'If the entry feels late, try a lighter release before the entry. Count across the silence.',
  },
  {
    title: 'Change the colour of a scene',
    brief:
      'Find a phrase with a note outside the key. A director wants the scene to feel unsettled until the last chord.',
    aim: 'What is the home key? Which note changes the colour and where does it lead?',
    first:
      'Play the bass and altered note alone. Record the full phrase and let the tension last until it resolves.',
    change:
      'The director wants warmth instead. Keep the melody and length. Change one supporting chord and connect the bass smoothly.',
    decide: 'Which chord will you substitute? Which note can stay still?',
    second:
      'Try the new bass under the melody. Restore the other voices and record at the original pace.',
    ask: 'Where did the mood turn? Which version felt more settled, and why?',
    test: 'Hum the melody over both versions. Where did the harmony change how the same note felt?',
    repair:
      'If the switch feels abrupt, keep a shared note and move one inner voice by step.',
  },
  {
    title: 'Make space for a soloist',
    brief:
      'Choose a passage with three lines. Prepare a piano rehearsal so a soloist can learn the middle voice by ear.',
    aim: 'Where does the middle voice enter? Which other line might cover it?',
    first:
      'Sing the middle line, play it alone, then record all three voices with that line in front.',
    change:
      'The soloist has arrived. Leave their line out after the entry, keep the bass moving and cue their next breath.',
    decide: 'Which note will you give them, then which voices will you keep?',
    second:
      'Record the thinner accompaniment. Sing the missing line against it without stopping.',
    ask: 'Hum the part you remember. In the second version, where did you need help coming in?',
    test: 'Sing the inner voice from memory against the second take. Where did you lose your place?',
    repair:
      'If the line is hard to enter, play only bass and cue. Add the upper voice back more quietly.',
  },
  {
    title: 'Write a short encore',
    singleBar: true,
    brief:
      'Choose one bar from an unfamiliar score. Write a 12-bar encore in three four-bar sections. Bring the opening back after a contrast.',
    aim: 'What makes your idea recognisable? How will the middle change its register and harmony?',
    first:
      'Sing the idea. Record the opening, a contrasting middle and a clear return in one pass.',
    change:
      'The presenter has cut your slot to eight bars. Keep the opening recognisable and the final cadence convincing.',
    decide: 'What will you cut or compress? Which detail will signal the return?',
    second:
      'Count two bars of opening, four of contrast and two of return. Record the entire new miniature.',
    ask: 'Signal the moment you recognise the opening again. What gave it away?',
    test: 'Count eight bars on playback. Can you sing the opening as soon as it returns?',
    repair:
      'If the return is hard to spot, repeat the opening rhythm exactly. Change only the final landing.',
  },
];

export const sources = {
  self: 'Self-review',
  listener: 'Listener feedback',
  teacher: 'Teacher feedback',
};
type Review = {
  kind: 'review';
  by: keyof typeof sources;
  revision: string;
};
type Choice = { kind: 'choose'; work: string; passage: string; selection?: Selection };
type Attempt = {
  kind: 'first' | 'second' | 'revise';
  recording?: string;
  retry?: string;
};
export type Decision = { note: string } & (Choice | Attempt | { kind: 'adapt' } | Review);
type Entry = Decision & { ts: number };
export type ApplicationsState = Record<number, Entry[]>;

const labels = {
  choose: 'Choose your passage',
  first: 'Record your first version',
  adapt: 'A change of plan',
  second: 'Record your new version',
  review: 'Compare the two versions',
  revise: 'Test one change',
  done: 'Revision saved',
};

function nextStep(last?: Entry): keyof typeof labels {
  if (!last) return 'choose';
  switch (last.kind) {
    case 'choose':
      return 'first';
    case 'first':
      return 'adapt';
    case 'adapt':
      return 'second';
    case 'second':
      return 'review';
    case 'review':
      return 'revise';
    case 'revise':
      return last.retry ? 'revise' : 'done';
  }
}

export function applicationPlan(
  state: ApplicationsState | undefined,
  index: number,
  now: number
) {
  const task = commissions[index]!;
  const entries = (state?.[index] ?? []).filter((r) => r.ts <= now);
  const choice = entries.findLast((r) => r.kind === 'choose');
  const current = choice ? entries.slice(entries.indexOf(choice)) : [];
  const last = current.at(-1);
  const review = current.findLast((r) => r.kind === 'review');
  const revision = last?.kind === 'revise' ? last.retry : review?.revision;
  const due = last?.kind === 'first' ? afterDays(last.ts, 1) : undefined;
  const waiting = due !== undefined && due > now;
  const step = nextStep(last);
  const done = step === 'done';
  const needsListener = done && review?.by === 'self';
  const cue = waiting
    ? 'First version saved. Come back another day for a new request.'
    : {
        choose: task.brief,
        first: task.first,
        adapt: task.change,
        second: task.second,
        review: 'Compare the two recordings and choose one change to try.',
        revise: revision ?? 'Try the change you chose.',
        done: needsListener
          ? 'Self-review saved. Invite a listener when you can.'
          : 'Keep this version and your feedback for the next rehearsal.',
      }[step];
  return {
    title: task.title,
    index,
    href: studio + '?application=' + (index + 1),
    cue,
    started: !!choice,
    done,
    ready: !waiting && !done,
    needsListener,
    due,
    entries,
    current,
    choice,
    review,
    last,
    step,
    waiting,
    heading: labels[step],
    task,
  };
}
type Plan = ReturnType<typeof applicationPlan>;

// Keep the handoff tied to a specific project and an exact passage. Only
// the learner can confirm that the recording fulfils their request.
export function recordingProject(
  state: ApplicationsState | undefined,
  query: URLSearchParams,
  selection: Selection,
  now: number
) {
  const index = Number(query.get('application')) - 1;
  if (!commissions[index] || !query.has('record') || query.get('recital') !== 'private')
    return;
  const plan = applicationPlan(state, index, now);
  if (
    !plan.choice?.selection ||
    !['first', 'second', 'revise'].includes(plan.step) ||
    selectionKey(plan.choice.selection) !== selectionKey(selection)
  )
    return;
  return plan;
}

// Attach a real performance only after the decision it tests. An earlier
// attempt, a sketch or a different set of bars can never fill a later slot.
export function matchesAttempt(plan: Plan, take: Performance, now: number) {
  const selection = plan.choice?.selection;
  return (
    !!selection &&
    !!plan.last &&
    take.ts > plan.last.ts &&
    take.ts <= now &&
    take.source === 'midi' &&
    take.take.notes.length > 0 &&
    selectionKey(take.selection) === selectionKey(selection) &&
    !plan.entries.some((r) => 'recording' in r && r.recording === take.id)
  );
}
export function saveDecision(
  state: ApplicationsState | undefined,
  index: number,
  ts: number,
  row: Decision,
  take?: Performance
) {
  const plan = applicationPlan(state, index, ts);
  const followUp = plan.needsListener && row.kind === 'review' && row.by !== 'self';
  if (
    !row.note.trim() ||
    (state?.[index]?.length ?? 0) !== plan.entries.length ||
    (row.kind !== 'choose' && (plan.waiting || (plan.step !== row.kind && !followUp))) ||
    (row.kind === 'choose' && (!row.work.trim() || !row.passage.trim())) ||
    (row.kind === 'review' &&
      (!row.revision.trim() || row.note.trim() === row.revision.trim())) ||
    ('retry' in row &&
      row.retry !== undefined &&
      (row.kind !== 'revise' || !row.retry.trim())) ||
    ('recording' in row &&
      row.recording !== undefined &&
      (!take || take.id !== row.recording || !matchesAttempt(plan, take, ts)))
  )
    return state;
  return { ...state, [index]: [...plan.entries, { ...row, ts }] };
}

export function applicationHistory(state: ApplicationsState | undefined) {
  return commissions.flatMap((task, i) => {
    let work = '';
    return (state?.[i] ?? []).map((row) => {
      if (row.kind === 'choose') work = row.work + ' · ' + row.passage;
      const source =
        row.kind === 'review'
          ? sources[row.by]
          : row.kind === 'first' || row.kind === 'second' || row.kind === 'revise'
            ? row.recording
              ? 'MIDI'
              : 'Offline · Self-reported'
            : '';
      const recording = 'recording' in row ? row.recording : undefined;
      return {
        ts: row.ts,
        title: task.title,
        detail: [work, labels[row.kind], source].filter(Boolean).join(' · '),
        note: row.note,
        cue:
          row.kind === 'review'
            ? row.revision
            : row.kind === 'revise'
              ? row.retry
              : undefined,
        href: studio + '?application=' + (i + 1),
        recording,
      };
    });
  });
}
