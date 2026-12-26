// These are the pianist's own observations. A comparison can support a
// working explanation without proving that it is the only possible cause.
export const issues = {
  timing: 'Pulse or rhythm',
  coordination: 'Hands together',
  notes: 'Notes or leaps',
  voicing: 'Voicing',
  dynamics: 'Dynamics or phrasing',
  pedal: 'Pedal clarity',
  memory: 'Memory or recovery',
  other: 'Something else',
};

export const observations = {
  supports: 'The change supported my prediction',
  different: 'The result didn’t match. Test another cause',
  unclear: 'I can’t tell yet. Change the test',
};
export const outcomes = {
  held: 'It held in the phrase without a prompt',
  fragile: 'It broke down or needed help. Change the repair',
  different: 'I suspect a different cause. Test it',
};

export type Issue = keyof typeof issues;
export type DiagnosisEvent =
  | { type: 'locate'; spot: string; symptom: string; issue: Issue }
  | { type: 'predict'; cause: string; experiment: string; expected: string }
  | { type: 'observe'; heard: string; result: keyof typeof observations }
  | { type: 'repair'; change: string; criterion: string }
  | { type: 'rejoin'; heard: string; result: keyof typeof outcomes };
export type DiagnosisEntry = DiagnosisEvent & { ts: number };

function next(last?: DiagnosisEntry) {
  if (!last) return 'locate';
  switch (last.type) {
    case 'locate':
      return 'predict';
    case 'predict':
      return 'observe';
    case 'observe':
      return last.result === 'supports' ? 'repair' : 'predict';
    case 'repair':
      return 'rejoin';
    case 'rejoin':
      if (last.result === 'held') return 'done';
      return last.result === 'different' ? 'predict' : 'repair';
  }
}

export function diagnosisPlan(entries: DiagnosisEntry[]) {
  const last = entries.at(-1);
  const step = next(last);
  const focus = entries.find((e) => e.type === 'locate');
  const prediction = entries.findLast((e) => e.type === 'predict');
  const repair = entries.findLast((e) => e.type === 'repair');
  const retry =
    (last?.type === 'rejoin' && last.result !== 'held') ||
    (last?.type === 'observe' && last.result !== 'supports');
  const spot = focus?.spot ?? '';
  const criterion = step === 'rejoin' || step === 'done' ? (repair?.criterion ?? '') : '';
  const prompts = {
    locate: [
      'Find one weak spot',
      'Where did the sound first differ from what you intended?',
    ],
    predict: [
      retry
        ? last.result === 'unclear'
          ? 'Change the test'
          : 'Test another cause'
        : 'Make a prediction',
      'Name one likely cause and a comparison that could rule it out.',
    ],
    observe: ['What did you hear?', 'Compare the two versions at ' + spot + '.'],
    repair: [
      retry ? 'Change your repair' : 'Plan one repair',
      'Choose a small change and decide how you’ll know it worked.',
    ],
    rejoin: [
      'Did it hold in context?',
      'Play through ' + spot + ' from an earlier phrase without prompts.',
    ],
    done: ['Back in the music', 'Check what stayed on another day.'],
  } as const;
  const [title, cue] = prompts[step];
  return {
    step,
    done: step === 'done',
    title,
    cue,
    spot,
    criterion,
    retry,
    last,
    focus,
    prediction,
    repair,
  };
}

type Plan = ReturnType<typeof diagnosisPlan>;
const same = (a: string, b: string) => {
  const clean = (s: string) =>
    s
      .trim()
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s.,!?]+/gu, '');
  return clean(a) === clean(b);
};
const text = (...values: string[]) =>
  values.every(
    (s) => typeof s === 'string' && s.length <= 360 && /[\p{L}\p{N}]/u.test(s)
  );

// Keep form and storage validation in sync, including after a reload.
export const incomplete = 'Complete each field in a few words.';
export function diagnosisError(plan: Plan, event: DiagnosisEvent): string | undefined {
  const { last, focus, prediction, repair } = plan;
  if (plan.done || event.type !== plan.step)
    return 'This step has changed. Reopen the project.';
  switch (event.type) {
    case 'locate':
      if (!Object.hasOwn(issues, event.issue) || !text(event.spot, event.symptom))
        return incomplete;
      if (same(event.spot, event.symptom))
        return 'Describe the slip separately from its location.';
      break;
    case 'predict':
      if (!text(event.cause, event.experiment, event.expected)) return incomplete;
      if (focus && same(event.cause, focus.symptom))
        return 'What might explain the symptom you heard?';
      if (same(event.cause, event.experiment) || same(event.experiment, event.expected))
        return 'Describe the change and the sound you expect separately.';
      if (prediction && last?.type === 'observe' && last.result === 'unclear') {
        if (same(event.experiment, prediction.experiment))
          return 'The first comparison was unclear. Change one detail of the test.';
      } else if (prediction && same(event.cause, prediction.cause)) {
        return 'The last result points elsewhere. Try a different explanation.';
      }
      break;
    case 'observe':
      if (!Object.hasOwn(observations, event.result) || !text(event.heard))
        return incomplete;
      break;
    case 'repair':
      if (!text(event.change, event.criterion)) return incomplete;
      if (same(event.change, event.criterion))
        return 'Name a sound or action you can check after the exercise.';
      if (last?.type === 'rejoin' && repair && same(repair.change, event.change))
        return 'That repair needed help. Change one part of it before trying again.';
      break;
    case 'rejoin':
      if (!Object.hasOwn(outcomes, event.result) || !text(event.heard)) return incomplete;
      break;
  }
}

export function diagnose(
  entries: DiagnosisEntry[],
  event: DiagnosisEvent,
  now: number
): DiagnosisEntry[] {
  if (!Number.isFinite(now) || now < (entries.at(-1)?.ts ?? 0))
    throw new Error('Check the date before saving.');
  const error = diagnosisError(diagnosisPlan(entries), event);
  if (error) throw new Error(error);
  return [...entries, { ...event, ts: now }];
}

export function diagnosisHistory(entries: DiagnosisEntry[]) {
  const { spot } = diagnosisPlan(entries);
  return entries.map(({ ts, ...e }) => {
    switch (e.type) {
      case 'locate':
        return {
          ts,
          title: 'Weak spot',
          detail: spot + ' · ' + issues[e.issue],
          note: e.symptom,
        };
      case 'predict':
        return {
          ts,
          title: 'Possible cause at ' + spot,
          detail: e.cause,
          note: e.experiment,
          cue: 'Prediction · ' + e.expected,
        };
      case 'observe':
        return {
          ts,
          title: 'Comparison at ' + spot,
          detail: observations[e.result],
          note: e.heard,
        };
      case 'repair':
        return {
          ts,
          title: 'Repair at ' + spot,
          detail: e.change,
          cue: 'Listen for · ' + e.criterion,
        };
      case 'rejoin':
        return {
          ts,
          title: 'In context at ' + spot,
          detail: outcomes[e.result],
          note: e.heard,
        };
    }
  });
}
