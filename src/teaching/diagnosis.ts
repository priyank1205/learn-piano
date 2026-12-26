import type { ClipNote } from '../audio/index.ts';
import type { EventGrade } from '../grade/types.ts';
import type { NormalizedEvent } from '../midi.ts';
import { keyName } from '../theory.ts';
import { attacks, landmark, type Lesson, type Step } from './lesson.ts';

export const concerns = {
  pitch: 'Finding a key',
  octave: 'Octave',
  leap: 'Landing a jump',
  repeat: 'Repeated note',
  chord: 'Playing together',
  pulse: 'Keeping time',
  release: 'Joining notes',
  overlap: 'Clearing a join',
  length: 'Note lengths',
  memory: 'Playing without help',
  balance: 'Voicing',
  pedal: 'Pedal',
  setup: 'Timing check',
};
export type Concern = keyof typeof concerns;
export type Signal = {
  at: number;
  kind?: Concern;
  played?: number[];
  // Numbers are observations, never estimates of a player's intent or movement.
  ms?: number;
  count?: number;
  evidence?: string;
};
export function graded(
  event: EventGrade | undefined,
  lean?: number,
  extraAt = 0
): Signal | undefined {
  if (!event || event.status === 'on-time') return;
  const at = event.index < 0 ? extraAt : event.index;
  if (event.status === 'early' || event.status === 'late') {
    return {
      at,
      kind: lean !== undefined ? 'setup' : 'pulse',
      ms: Math.round(lean ?? event.timingErrorMs ?? 0),
    };
  }
  if (event.status === 'missing')
    return { at, evidence: 'This change didn’t register on the beat.' };
  if (event.status === 'extra')
    return {
      at,
      evidence:
        'An extra ' +
        event.played.map(keyName).join(' + ') +
        ' sounded near this change.',
    };
  return { at, played: event.played };
}

// Target indices come from the music that waits for the player. Do not
// align a free performance to a click or count a corrected note twice.
export function slips(
  steps: readonly { keys: number[] }[],
  notes: readonly ClipNote[],
  targets: readonly number[]
): Signal | undefined {
  const places = new Map<number, number[]>();
  notes.forEach((n, i) => {
    const at = targets[i];
    if (at === undefined || !steps[at] || steps[at].keys.includes(n.pitch)) return;
    const wrong = places.get(at) ?? [];
    wrong.push(n.pitch);
    places.set(at, wrong);
  });
  const top = [...places].sort((a, b) => b[1].length - a[1].length)[0];
  if (!top) return;
  const [at, wrong] = top;
  return { at, played: [wrong[0]!], count: wrong.length };
}

export type Spot = {
  key: string;
  labels: string[];
  title: string;
  label: string;
  steps: Step[];
  focus: number;
  kind: Concern;
  hint: string;
  observation: string;
  joined: boolean;
};
const keys = (values: number[]) => values.map(keyName).join(' + ');
const same = (a: number[], b: number[]) =>
  a.length === b.length && a.every((n) => b.includes(n));

function infer(steps: Step[], at: number, s: Signal): Concern {
  const target = steps[at]!.keys;
  const prev = steps[at - 1]?.keys;
  if (s.kind) return s.kind;
  if (
    s.played?.some(
      (n) => !target.includes(n) && target.some((k) => Math.abs(k - n) === 12)
    )
  )
    return 'octave';
  if (target.length > 1) return 'chord';
  if (prev && same(target, prev)) return 'repeat';
  if (prev && prev.every((k) => Math.abs(k - target[0]!) >= 6)) return 'leap';
  return 'pitch';
}

// Keep a small, replayable teaching example. Never store a player's raw take
// in preferences. Only the printed attacks count, never grace notes.
export function isolate(id: string, lesson: Lesson, s: Signal): Spot {
  const staff = lesson.staff;
  const all = staff
    ? staff.steps.map((step, i) => ({
        ...lesson.details?.[i],
        keys: step.keys,
        at: step.at,
        held: step.continuing,
      }))
    : attacks(lesson.notes, lesson.details);
  const at = Math.max(0, Math.min(s.at, all.length - 1));
  const start = Math.max(0, Math.min(at - 2, all.length - 5));
  const focus = at - start;
  const slice = all.slice(start, start + 5);
  const first = slice[0]!.at;
  const unit = slice[1] ? slice[1].at - first : 1;
  const steps = slice.map((t) => ({
    ...t,
    at: Math.round(((t.at - first) / unit) * 10000) / 10000,
  }));
  const target = steps[focus]!;
  const kind = infer(steps, focus, s);
  const detail = lesson.forGroup?.(start, start + steps.length) ?? lesson;
  const labels = steps.map((step, i) => {
    const change = 'Change ' + (start + i + 1);
    if (!staff) return step.label ? change + ' · ' + step.label : change;
    const bar =
      Math.floor(all[start + i]!.at / staff.page.meter) +
      staff.start +
      (staff.page.first ?? 1);
    return (bar ? 'Bar ' + bar : 'Pickup') + ' · ' + (step.label ?? change);
  });
  const label = labels[focus]!;
  const sign = steps.map((t) => [t.keys, t.at, t.held, t.finger]);
  const observation =
    s.evidence ??
    (s.ms !== undefined
      ? (kind === 'setup'
          ? 'The take had a consistent offset of '
          : keys(target.keys) + ' landed ') +
        Math.abs(s.ms) +
        ' ms ' +
        (s.ms < 0 ? 'early.' : 'late.')
      : s.played?.length
        ? 'I heard ' +
          keys(s.played) +
          ' where the score asks for ' +
          keys(target.keys) +
          '.' +
          ((s.count ?? 0) > 1 ? ' There were ' + s.count + ' corrections here.' : '')
        : 'Let’s check the move into ' + keys(target.keys) + '.');
  return {
    labels,
    key: JSON.stringify([id, start, labels, sign]),
    title: lesson.title,
    label,
    steps,
    focus,
    kind,
    observation,
    joined: !!lesson.joined,
    hint: target.hint ?? detail.action,
  };
}

// Keep the same music when a new error appears in the surrounding notes.
// A different landing gets its own memory and its own test.
export function refocus(spot: Spot, focus: number): Spot {
  const target = spot.steps[focus]!;
  const label = spot.labels[focus]!;
  const kind = infer(spot.steps, focus, { at: focus });
  return {
    ...spot,
    label,
    focus,
    kind,
    observation: 'Let’s work on ' + keys(target.keys) + ' in the same group.',
    hint: target.hint ?? 'Look at the next shape before you move.',
  };
}

export type Exercise = { title: string; why: string; cue: string; steps: Step[] };
const evenly = (groups: number[][]) => groups.map((keys, at) => ({ keys, at }));
export function exercise(spot: Spot, round: number): Exercise {
  const { steps, focus, kind } = spot;
  const target = steps[focus]!,
    before = steps[focus - 1];
  const pitch = target.keys[0]!,
    top = target.keys.at(-1)!;
  const name = keys(target.keys);
  const pair = before ? [before, target] : steps.slice(0, 2);
  const words = (title: string, why: string, cue: string, pattern: Step[] = pair) => ({
    title,
    why,
    cue,
    steps: pattern,
  });
  const back = steps.slice(Math.max(0, focus - 2), focus + 1);
  const alternative =
    round %
    (['balance', 'pedal', 'release', 'overlap', 'length', 'memory', 'repeat'].includes(
      kind
    ) ||
    (kind === 'chord' && !before)
      ? 2
      : 3);
  if (kind === 'pulse' || kind === 'setup') {
    if (alternative === 1)
      return words(
        'Keep the outline',
        'A chord change can interrupt an otherwise steady pulse.',
        'Play only the top note of each group. Keep the spacing you heard.',
        steps.map((s) => ({ ...s, keys: [s.keys.at(-1)!] }))
      );
    if (alternative === 2)
      return words(
        'Count across the join',
        'The beat may disappear while you prepare the next sound.',
        'Count the spaces aloud. Keep counting through the landing.',
        steps.slice(Math.max(0, focus - 1), focus + 2)
      );
    return words(
      'Tap the rhythm',
      kind === 'setup'
        ? 'A steady offset can come from your audio setup. Check it before changing how you play.'
        : 'Try removing the note changes. That helps separate counting from finding the keys.',
      'Play the rhythm on one key at a comfortable pace. Match the spaces in the example.',
      steps.map((s) => ({ at: s.at, keys: [60] }))
    );
  }
  if (kind === 'balance' || kind === 'pedal') {
    const voice = kind === 'balance';
    const line = steps.map((s) => ({
      at: s.at,
      keys: [voice ? s.keys.at(-1)! : s.keys[0]!],
    }));
    return alternative === 0
      ? words(
          voice ? 'Trace the top line' : 'Find each bass change',
          voice
            ? 'The melody may be getting lost in the other notes.'
            : 'Listen for where one bass note gives way to the next.',
          voice
            ? 'Play the highest notes alone and sing their shape.'
            : 'Play the lowest notes without pedal. Listen for the changes.',
          line
        )
      : words(
          voice ? 'Let one line lead' : 'Compare with dry sound',
          voice
            ? 'A quieter accompaniment can leave room for the line.'
            : 'A clean release can make the next harmony easier to hear.',
          voice
            ? 'Add the other notes very quietly. Can you follow the same line?'
            : 'Try the phrase dry. Then add pedal only where you want the sound to carry.',
          steps
        );
  }
  if (kind === 'length') {
    return alternative === 0
      ? words(
          'Count to the release',
          'The hand can leave early while the eye looks ahead.',
          'Count aloud from the written note to its end. Lift on that count, even if the next note comes later.',
          [target]
        )
      : words(
          'Separate the hands',
          'The next attack and the last release may need different counts.',
          'Say “up” at the written release. Then add the next change.',
          steps.slice(Math.max(0, focus - 1), focus + 2)
        );
  }
  if (kind === 'overlap') {
    return alternative === 0
      ? words(
          'Clear the first note',
          'Holding the first key too long can blur the next sound.',
          'Play without pedal. Release the first key as soon as you hear the second.'
        )
      : words(
          'Compare two endings',
          'A tiny break can help you hear when the first sound stops.',
          'Leave a small space once. Repeat the pair with a smooth join.',
          evenly([...pair, ...pair].map((s) => s.keys))
        );
  }
  if (kind === 'release') {
    return alternative === 0
      ? words(
          'Listen to the join',
          'A gap can come from lifting before the next key is ready.',
          'Play without pedal. Let the first key rise as the next one goes down.'
        )
      : words(
          'Move the release',
          'Try changing only the end of the note.',
          'Hear the first two sounds as one line. Repeat the join and add its neighbour.',
          steps.slice(Math.max(0, focus - 1), focus + 2)
        );
  }
  if (kind === 'memory') {
    return alternative === 0
      ? words(
          'Start in the middle',
          'The previous notes may be acting as your only cue.',
          'Look away. Sing the landing, then find it without a run-up.',
          steps.slice(focus, focus + 2)
        )
      : words(
          'Build backwards',
          'Connecting the lead-in can give you another way to remember.',
          'Find the last shape. Add the notes that lead into it.',
          back
        );
  }
  if (kind === 'chord' && target.keys.length > 1) {
    const shared = target.keys.filter((k) => before?.keys.includes(k));
    if (alternative === 1)
      return words(
        'Frame the chord',
        'The distance between the outer notes can help you place the middle.',
        'Sound the edges first. Release, then play the full shape together.',
        evenly([[pitch], [top], target.keys])
      );
    if (alternative === 2 && before)
      return words(
        'Keep a landmark',
        shared.length
          ? 'Both shapes share ' + keys(shared) + '.'
          : 'Having to find every note at once can delay a landing.',
        shared.length
          ? 'Stay above the shared keys as the other fingers move. Sound the new shape together.'
          : 'Look at the lowest key of the new shape first. Move before you press.'
      );
    return words(
      'Build one sound',
      'This separates finding each key from starting all of them together.',
      'Play from bottom to top. Release, then land the whole shape as one sound.',
      evenly([...target.keys.map((k) => [k]), target.keys])
    );
  }
  if (kind === 'repeat')
    return words(
      'Let the key come back',
      'The same key needs to rise before it can sound again.',
      alternative
        ? 'Count aloud. Leave a tiny silence after each sound.'
        : 'Feel the key return under your fingertip, then play it again.',
      alternative ? evenly([target.keys, target.keys, target.keys]) : pair
    );
  if (alternative === 1 && before)
    return words(
      'Start at the destination',
      'The landing may be clear by itself, but hard to reach from the previous shape.',
      'Find ' + name + ' first. Go back one change, then return to it.',
      [target, before, target].map((s, at) => ({ ...s, at }))
    );
  if (alternative === 2)
    return words(
      'Look one step ahead',
      'The search may be starting too late.',
      'Name the next key while the current one is sounding. Then move.',
      steps.slice(Math.max(0, focus - 1), focus + 2)
    );
  if (alternative === 1)
    return words(
      'Find it by touch',
      'A nearby black-key group gives you a second landmark.',
      'Locate ' + landmark(pitch) + '. Let go and find ' + name + ' once more.',
      evenly([target.keys, target.keys])
    );
  if (kind === 'leap')
    return words(
      'Prepare the landing',
      'The jump may need an earlier look at the destination.',
      'Look at ' +
        name +
        ' first. Travel with the hand, touch the key silently, then sound it.'
    );
  return words(
    kind === 'octave' ? 'Choose the register' : 'Find the landmark',
    kind === 'octave'
      ? 'The note name repeats in several places. Use the octave number to pick the right one.'
      : 'This first try separates locating the note from moving to it in time.',
    'Find ' + name + ', ' + landmark(pitch) + '. ' + 'Play it once and release.',
    [target]
  );
}

export function bridge(spot: Spot, round: number, heard: Observations) {
  if (spot.kind === 'pulse' && heard.rhythm !== undefined && round % 3 === 0)
    return 'The rhythm held on one key. Add the pitches and listen for the same spacing.';
  if (spot.kind === 'chord' && heard.spread !== undefined)
    return 'You placed the chord in isolation. Try arriving from the previous shape.';
  if (spot.kind === 'release' && spot.joined && heard.gap !== undefined)
    return 'The notes joined in the short exercise. Keep that connection as you add the rest.';
  if (spot.kind === 'balance')
    return 'Now listen for the highest notes through the whole texture.';
  if (spot.kind === 'pedal')
    return 'Put the pedal back in. Listen for a clean change of harmony.';
  if (exercise(spot, round).steps.length === 1 && spot.steps.length > 1)
    return 'You found the key on its own. Can you reach it as part of the phrase?';
  return 'The notes worked in the short exercise. Try the group without lights.';
}

export function model(steps: Step[]): ClipNote[] {
  const gaps = steps
    .slice(1)
    .map((s, i) => s.at - steps[i]!.at)
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  const rate = 0.65 / (gaps[Math.floor(gaps.length / 2)] ?? 1);
  return steps.flatMap((s, i) =>
    s.keys.map((pitch) => ({
      pitch,
      at: (s.at - steps[0]!.at) * rate,
      duration: Math.min(2, (steps[i + 1] ? steps[i + 1]!.at - s.at : 1) * rate * 0.92),
    }))
  );
}

export type Observations = {
  gap?: number;
  spread?: number;
  balance?: number;
  lifts?: number;
  down?: boolean;
  rhythm?: number;
  slowAt?: number;
};
// Only compare matched note groups. A fixed velocity or missing pedal
// messages say nothing about musical control. No inference of physical hands.
export function measure(
  steps: Step[],
  notes: ClipNote[],
  targets: number[],
  events: NormalizedEvent[]
): Observations {
  const first = events.find((e) => e.type === 'on');
  if (
    !first ||
    events.some(
      (e) => e.portId !== first.portId || e.channel !== first.channel || e.tsSynthetic
    )
  )
    return {};
  const ons = events.filter((e) => e.type === 'on');
  if (ons.length !== notes.length || ons.some((e, i) => e.pitch !== notes[i]!.pitch))
    return {};
  const groups = steps.map((_, i) =>
    notes.flatMap((n, j) => (targets[j] === i ? [{ ...n, v: ons[j]!.velocity }] : []))
  );
  if (
    groups.some(
      (g, i) =>
        !same(
          g.map((n) => n.pitch),
          steps[i]!.keys
        )
    )
  )
    return {};
  const out: Observations = {};
  const chords = groups.filter((g) => g.length > 1);
  if (chords.length) {
    out.spread = Math.round(
      1000 * Math.max(...chords.map((g) => g.at(-1)!.at - g[0]!.at))
    );
    const diffs = chords.map((g) => {
      const order = g.toSorted((a, b) => a.pitch - b.pitch);
      return order.at(-1)!.v - order[0]!.v;
    });
    if (new Set(ons.map((e) => e.velocity)).size > 1)
      out.balance = Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length);
  }
  const gaps = notes
    .slice(1)
    .flatMap((n, i) =>
      steps.length === notes.length && n.pitch !== notes[i]!.pitch
        ? [n.at - notes[i]!.at - notes[i]!.duration]
        : []
    );
  if (gaps.length) out.gap = Math.round(1000 * Math.max(...gaps));
  if (steps.length >= 3) {
    const ratios = groups
      .slice(1)
      .map((g, i) => (g[0]!.at - groups[i]![0]!.at) / (steps[i + 1]!.at - steps[i]!.at));
    const sorted = ratios.toSorted((a, b) => a - b);
    const middle =
      (sorted[Math.floor((sorted.length - 1) / 2)]! +
        sorted[Math.floor(sorted.length / 2)]!) /
      2;
    const deviations = ratios.map((r) => Math.abs(r / middle - 1));
    if (middle > 0 && Number.isFinite(middle)) {
      out.rhythm = Math.round(100 * Math.max(...deviations));
      out.slowAt = deviations.indexOf(Math.max(...deviations)) + 2;
    }
  }
  const pedals = events.filter((e) => e.cc?.num === 64);
  if (pedals.length) {
    let down = false,
      lifts = 0;
    for (const e of pedals) {
      const next = e.cc!.val >= 64;
      if (down && !next) lifts++;
      down = next;
    }
    out.lifts = lifts;
    out.down = down;
  }
  return out;
}
