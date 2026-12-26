import { noteNameOf } from '../theory.ts';
import { takeaway, type Focus } from '../daily/music.ts';
import { studies } from '../daily/etudes.ts';
import { material, type Entry } from './model.ts';
import { sameConditions, focusFor } from './focus.ts';
import type { Feedback } from './capture.ts';

export function changeSince(before: Entry, after: Entry, bar?: number) {
  if ((before.recital && !before.timed) || (after.recital && !after.timed))
    return 'Listen for where you kept going and how you found the pulse again.';
  if (before.kind === 'musicality' && before.group === after.group)
    return 'Listen for how the two interpretations differ. ' + (after.tip ?? '');
  if (before.kind === 'improv')
    return 'Listen for the idea you kept and the ending you changed.';
  if (!sameConditions(before, after))
    return 'Different practice conditions. Compare by ear.';
  if (bar) {
    const issues = (e: Entry) =>
      e.trace!.faults.filter((f) => f.bar === bar && f.kind !== 'gap').length;
    const diff = issues(before) - issues(after);
    const label = after.timed ? 'slip' : 'correction';
    const prefix = 'Bar ' + bar + ' · ';
    if (diff)
      return (
        prefix +
        Math.abs(diff) +
        (diff > 0 ? ' fewer ' : ' more ') +
        label +
        (Math.abs(diff) === 1 ? '' : 's') +
        ' this time.'
      );
    if (!issues(after))
      return prefix + 'Clean in both takes. Listen to how the notes join.';
    return (
      prefix +
      'Same number of ' +
      label +
      's. Listen for the change that needs a second try.'
    );
  }
  if (after.kind === 'daily')
    return takeaway(
      before.take,
      after.take,
      true,
      after.group.split('/')[1] as Focus,
      studies.get(after.group.split('/').slice(2).join('/'))?.cues
    );
  if (
    after.timed &&
    before.trace?.onTime !== undefined &&
    after.trace?.onTime !== undefined
  ) {
    const diff = after.trace.onTime - before.trace.onTime;
    if (diff)
      return (
        Math.abs(diff) +
        ' ' +
        (diff > 0 ? 'more' : 'fewer') +
        ' on-time ' +
        (Math.abs(diff) === 1 ? 'change' : 'changes') +
        ' at ' +
        after.bpm +
        ' bpm.'
      );
    if (
      before.release &&
      after.release &&
      before.release.total === after.release.total &&
      after.release.total > 0
    ) {
      return (
        'You matched ' +
        after.release.matched +
        ' of ' +
        after.release.total +
        ' releases at ' +
        after.bpm +
        ' bpm, compared with ' +
        before.release.matched +
        ' last time.'
      );
    }
    return (
      'Both takes landed ' +
      after.trace.onTime +
      ' of ' +
      after.trace.changes +
      ' changes on time.'
    );
  }
  const diff = before.take.corrections - after.take.corrections;
  if (diff)
    return (
      Math.abs(diff) +
      (diff > 0 ? ' fewer ' : ' more ') +
      (Math.abs(diff) === 1 ? 'correction' : 'corrections') +
      ' this time.'
    );
  if (!after.take.corrections) {
    const gaps = (e: Entry) =>
      e.trace?.faults.filter((f) => f.kind === 'gap').length ?? 0;
    if (
      gaps(before) > gaps(after) &&
      before.trace?.bars.length &&
      after.trace?.bars.length
    )
      return 'Fewer long pauses this time. Listen for the connection between notes.';
    return 'No corrections in either take. Listen for how the notes join.';
  }
  return 'Same number of corrections. Listen for where the melody flows more easily.';
}

const names = (keys: number[]) =>
  keys.map((p) => noteNameOf(p).replace('#', '♯')).join(' + ');
export type Advice = {
  heading: string;
  observation: string;
  action: string;
  bar?: number;
  note?: Feedback;
  slowerBeat?: number;
};
export function coach(e: Entry, past: Entry[], notes: Feedback[]): Advice {
  const { priority, fault, count } = focusFor(e, past, notes);
  if (e.recital && !e.timed && !priority)
    return {
      heading: 'One take · Listen back',
      observation: 'Unscored recording. Where did you keep going after a slip?',
      action:
        e.recital === 'audience'
          ? 'Ask your listener where the pulse felt strongest. Save one comment below.'
          : 'Pick a bar to practise starting again. Save it as your next focus.',
    };
  if (priority)
    return {
      heading: priority.bar ? 'Bar ' + priority.bar + ' · Your focus' : 'Your focus',
      observation: priority.text,
      action:
        priority.source === 'teacher'
          ? 'From your teacher. Try it once, then record again.'
          : priority.source === 'listener'
            ? 'From a listener. Listen back after one more try.'
            : 'Record again and check this one thing.',
      bar: priority.bar,
      note: priority,
    };
  if (e.kind === 'musicality')
    return {
      heading: 'Listen for one detail',
      observation: e.observation!,
      action: e.tip!,
    };
  if (e.kind === 'technique')
    return { heading: 'Technique check', observation: e.observation!, action: e.tip! };
  if (!e.selection)
    return {
      heading: e.kind === 'improv' ? 'Listen for one idea' : 'On your next pass',
      observation:
        e.kind === 'improv'
          ? (e.observation ?? 'Listen to your own line without the backing.')
          : e.take.corrections
            ? 'Slow down at the change that took a second try.'
            : 'Try the phrase once without the guides.',
      action: e.tip!,
    };
  const s = e.selection;
  if (fault) {
    const { bar, step, kind, expected, played, ms } = fault;
    const target = names(expected);
    const focus = 'Bar ' + bar + ' · Change ' + step;
    const timing = kind === 'late' || kind === 'early';
    const repeat = count
      ? ' This also came up in ' + count + ' recent ' + (count === 1 ? 'take.' : 'takes.')
      : '';
    const observation = timing
      ? target + ' came ' + (ms ? Math.abs(ms) + ' ms ' : '') + kind + '.'
      : kind === 'gap'
        ? 'There was a longer pause before ' + target + '.'
        : kind === 'missing'
          ? 'The score expected ' + target + ' here.'
          : kind === 'extra'
            ? 'An extra ' +
              (played?.length ? names(played) : 'note') +
              ' sounded near ' +
              target +
              '.'
            : kind === 'short'
              ? 'The bass note ended before its last beat.'
              : (played?.length ? 'You played ' + names(played) + '. ' : '') +
                'The target was ' +
                target +
                '.';
    const action = timing
      ? (kind === 'early'
          ? 'Let the click set the pace before you play '
          : 'Set your fingers a little earlier for ') +
        target +
        '. Try two passes at ' +
        Math.max(24, Math.round(e.bpm! * 0.8)) +
        ' bpm.'
      : kind === 'gap'
        ? 'Connect the note before it to ' +
          target +
          ' twice slowly. Keep the space if it was intentional.'
        : kind === 'short'
          ? 'Keep the bass down while your right hand moves. Repeat twice.'
          : 'Find ' +
            target +
            ' slowly. Play the bar twice without stopping, then retake the passage.';
    return {
      heading: focus,
      observation: observation + repeat,
      action,
      bar,
      slowerBeat: timing ? Math.max(24, Math.round(e.bpm! * 0.8)) : undefined,
    };
  }

  if (e.take.corrections)
    return {
      heading: 'Smooth the changes',
      observation: 'This take needed a second try in places.',
      action: 'Listen at 75% and mark the first spot you want to repeat.',
    };
  if (e.take.assisted)
    return {
      heading: 'Try it without the lights',
      observation: 'You found every change with the guides.',
      action:
        'Hide the key guides and try the same passage once. Listen for any new pauses.',
    };
  if (e.timed)
    return {
      heading: 'Keep the pulse',
      observation: 'Every change landed on time at ' + e.bpm + ' bpm.',
      action: 'Try the same passage once from memory. Listen for an even pulse.',
    };
  const changes = material(s).steps;
  const last = changes.at(-1);
  return {
    heading: 'Keep it flowing',
    observation: 'You played the passage without a correction.',
    action:
      last && changes.length > 1
        ? 'Listen to the score. Match the space between ' +
          names(changes.at(-2)!.keys) +
          ' and ' +
          names(last.keys) +
          ' on your next pass.'
        : 'Match the length of the note you hear in the score.',
  };
}
