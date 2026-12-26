import { useEffect, useEffectEvent, useReducer, useRef, useState } from 'react';
import { audio, session, useAudioTick, type ClipNote } from '../audio/index.ts';
import type { Study } from '../curriculum/patterns.ts';
import { Rehearsal, type Take } from '../daily/music.ts';
import { previewEvent, assess } from '../ear/check.ts';
import { clip, type Exercise } from '../ear/music.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { midi, type NormalizedEvent } from '../midi.ts';
import { useAudition } from '../song/useAudition.ts';
import { store } from '../store/index.ts';
import type { Marks } from './check.ts';

export interface Played {
  take: Take;
  events: NormalizedEvent[];
  origin: number;
  end: number;
}
type Clock = { kind: 'listen' | 'test'; start: number; end: number };

/** What both kinds of paper share. A take that is interrupted is thrown away. */
function useDesk(preview: boolean, running: boolean, onStop: () => void) {
  const stopped = useEffectEvent(onStop);
  const live = useEffectEvent(() => running);
  useEffect(() => {
    const before = audio.mode;
    session.setMode('dry');
    const halt = () => {
      if (live()) stopped();
    };
    const off = preview ? () => {} : midi.onDisconnect(halt);
    const hide = () => document.hidden && halt();
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && halt();
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', escape);
    return () => {
      off();
      session.stopPulse();
      session.stopClip();
      session.panic();
      session.setMode(before);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', escape);
    };
  }, [preview]);
}
function useEnd(clock: Clock | undefined, end: () => void) {
  const onEnd = useEffectEvent(end);
  useEffect(() => {
    if (!clock) return;
    const timer = window.setTimeout(
      () => onEnd(),
      Math.max(0, clock.end - performance.now())
    );
    return () => window.clearTimeout(timer);
  }, [clock]);
}

/** One take of a written or named study, against the click. */
export function useTake(
  study: Study,
  bpm: number,
  preview: boolean,
  done: (p: Played) => void,
  stopped: (p: Played) => void,
  free?: { active: boolean; halt: () => void }
) {
  const [hand] = useState(() => new Rehearsal());
  const [clock, setClock] = useState<Clock>();
  const [error, fail] = useState('');
  const { prepare, busy, issue } = useAudition();
  const events = useRef<NormalizedEvent[]>([]);
  const tick = useAudioTick(!!clock, 30);
  const beat = clock ? ((tick - clock.start) * bpm) / 60000 : 0;

  function played(end: number): Played {
    hand.releaseAll(end);
    const origin = clock!.start;
    return { take: hand.take(), events: [...events.current], origin, end };
  }
  function halt() {
    session.stopPulse();
    session.panic();
    setClock(undefined);
    if (clock) stopped(played(performance.now()));
  }
  useDesk(preview, !!clock || !!free?.active, () => (clock ? halt() : free?.halt()));
  useEnd(clock, () => {
    session.stopPulse();
    setClock(undefined);
    done(played(clock!.end));
  });
  async function begin() {
    fail('');
    if (!(await prepare(preview))) return;
    const pulse = session.startPulse({
      bpm,
      countInBeats: study.meter,
      beats: study.beats,
      beatsPerBar: study.meter,
    });
    if (!pulse) {
      fail('The pulse couldn’t start. Try again.');
      return;
    }
    setClock({
      kind: 'test',
      start: pulse.gridStartMs,
      end: pulse.gridStartMs + (study.beats * 60000) / bpm,
    });
  }
  function play(input: KeyInput) {
    if (!clock || input.ts > clock.end) return;
    if (preview) events.current.push(previewEvent(input, events.current.length));
    else if (input.event) events.current.push(input.event);
    if (input.ts >= clock.start - 180) hand.record(input, false);
  }
  return {
    begin,
    play,
    halt,
    busy,
    error: error || issue,
    running: !!clock,
    count: clock && beat < 0 ? Math.min(study.meter, Math.ceil(-beat)) : 0,
    beat,
  };
}

/** One round by ear. Listens are limited and nothing on the keyboard helps. */
export function useRound(
  exercise: Exercise,
  preview: boolean,
  done: (p: Played & { marks: Marks }) => void,
  stopped: () => void
) {
  const { item, steps, study } = exercise;
  const { lesson, bpm } = item;
  const [hand] = useState(() => new Rehearsal());
  const [, paint] = useReducer((n: number) => n + 1, 0);
  const [clock, setClock] = useState<Clock>();
  const [listens, heard] = useState(0);
  const [wrong, miss] = useState(false);
  const [error, fail] = useState('');
  const { prepare, busy, issue } = useAudition();
  const events = useRef<NormalizedEvent[]>([]);
  const misses = useRef(new Set<number>());
  const from = useRef(0);
  const closed = useRef(false);
  const tick = useAudioTick(!!clock, 30);
  const timed = !!lesson.bpm;
  const testing = clock?.kind === 'test';
  const beat = clock ? ((tick - clock.start) * bpm) / 60000 : 0;

  function halt() {
    session.stopClip();
    session.stopPulse();
    session.panic();
    setClock(undefined);
    stopped();
  }
  // Once the music has been heard, leaving the page ends the paper too.
  useDesk(preview, listens > 0, halt);
  function finish(origin: number, end: number, speed?: number) {
    if (closed.current) return;
    closed.current = true;
    const result = assess(
      exercise,
      events.current,
      origin,
      store.settings,
      misses.current,
      speed
    );
    done({
      marks: {
        accuracy: result.accuracy,
        pulse: result.timing,
        trouble: result.trouble,
        focus:
          result.issue ??
          (result.focus === 'rhythm'
            ? 'pulse'
            : result.focus === 'chord'
              ? 'chord'
              : 'pitch'),
        cue: result.cue,
      },
      take: hand.take(),
      events: [...events.current],
      origin,
      end,
    });
  }
  useEnd(clock, () => {
    const { kind, start, end } = clock!;
    setClock(undefined);
    if (kind === 'listen') {
      session.stopClip();
      from.current ||= end;
      return;
    }
    session.stopPulse();
    hand.releaseAll(end);
    finish(start, end, bpm);
  });
  async function listen() {
    if (clock || busy || listens >= lesson.limit) return;
    fail('');
    if (!(await prepare(true))) return;
    const notes: ClipNote[] = clip(exercise.prompt, bpm);
    const sound = session.playClip(notes);
    if (!sound) {
      fail('Sound couldn’t start. Try again.');
      return;
    }
    heard((n) => n + 1);
    setClock({ kind: 'listen', start: sound.startsAtMs, end: sound.endsAtMs });
  }
  async function begin() {
    if (clock || !listens || !timed) return;
    fail('');
    if (!(await prepare(preview))) return;
    const pulse = session.startPulse({
      bpm,
      countInBeats: 4,
      beats: study.beats,
      beatsPerBar: 4,
    });
    if (!pulse) {
      fail('The pulse couldn’t start. Try again.');
      return;
    }
    setClock({
      kind: 'test',
      start: pulse.gridStartMs,
      end: pulse.gridStartMs + (study.beats * 60000) / bpm,
    });
  }
  function play(input: KeyInput) {
    if (closed.current) return;
    if (testing) {
      if (input.ts > clock!.end) return;
      if (preview) events.current.push(previewEvent(input, events.current.length));
      else if (input.event) events.current.push(input.event);
      if (input.ts >= clock!.start - 180) hand.record(input, false);
      return;
    }
    if (clock || !listens || timed || busy || input.ts < from.current) {
      if (!input.down) hand.release(input.pitch, input.ts);
      return;
    }
    const target = steps[hand.cursor];
    if (!target) return;
    if (input.event) events.current.push(input.event);
    if (input.down) {
      const correct = target.keys.includes(input.pitch);
      if (!correct) misses.current.add(hand.cursor);
      miss(!correct);
    }
    if (hand.play(input, target, preview, false, true, target.continuing)) {
      miss(false);
      if (hand.cursor === steps.length) finish(from.current, input.ts);
    }
    paint();
  }
  return {
    listen,
    begin,
    play,
    halt,
    busy,
    error: error || issue,
    listening: clock?.kind === 'listen',
    testing,
    listens,
    left: lesson.limit - listens,
    timed,
    wrong,
    cursor: Math.min(hand.cursor, steps.length - 1),
    selected: hand.selected,
    count: testing && beat < 0 ? Math.min(4, Math.ceil(-beat)) : 0,
  };
}
