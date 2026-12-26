import { useEffect, useEffectEvent, useReducer, useRef, useState } from 'react';
import { audio, session, useAudioTick, type ClipNote } from '../audio/index.ts';
import { Rehearsal, type Take } from '../daily/music.ts';
import { previewEvent } from '../ear/check.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { midi, type NormalizedEvent } from '../midi.ts';
import { notesFeedback, timedFeedback, type Feedback } from '../reading/check.ts';
import { decorates, example, type Score } from '../reading/music.ts';
import { useAudition } from '../song/useAudition.ts';
import { store } from '../store/index.ts';

export interface Turn {
  feedback: Feedback;
  take: Take;
  events: NormalizedEvent[];
  origin: number;
  ms: number;
  silent: boolean;
}
type Clock = { kind: 'listen' | 'take'; start: number; end: number };

/** One turn at a tune, or at a single bar of it. Without a beat the music
 * waits for each note. With one, a take runs from the count-in to the end. */
export function useTurn(
  score: Score,
  bpm: number,
  timed: boolean,
  preview: boolean,
  band: ClipNote[] | undefined,
  lights: boolean,
  done: (turn: Turn) => void
) {
  const [hand] = useState(() => new Rehearsal());
  const [, paint] = useReducer((n: number) => n + 1, 0);
  const [clock, setClock] = useState<Clock>();
  const [wrong, miss] = useState<number>();
  const [error, fail] = useState('');
  const { prepare, busy, issue } = useAudition();
  const events = useRef<NormalizedEvent[]>([]);
  const misses = useRef(new Set<number>());
  const spent = useRef({ last: 0, ms: 0 });
  const closed = useRef(false);
  const tick = useAudioTick(!!clock, 30);
  const beat = clock ? ((tick - clock.start) * bpm) / 60000 : 0;
  const { meter } = score.page;
  const taking = clock?.kind === 'take';

  function silence() {
    session.stopPulse();
    session.stopClip();
  }
  function finish(feedback: Feedback, origin: number, ms: number) {
    if (closed.current) return;
    closed.current = true;
    done({
      feedback,
      take: hand.take(),
      events: [...events.current],
      origin,
      ms,
      silent: !events.current.some((e) => e.type === 'on'),
    });
  }
  const onEnd = useEffectEvent(() => {
    const { kind, start, end } = clock!;
    silence();
    setClock(undefined);
    if (kind === 'listen') return;
    hand.releaseAll(end);
    finish(
      timedFeedback(score, bpm, start, events.current, store.settings),
      start,
      end - start
    );
  });
  useEffect(() => {
    if (!clock) return;
    const timer = window.setTimeout(
      () => onEnd(),
      Math.max(0, clock.end - performance.now())
    );
    return () => window.clearTimeout(timer);
  }, [clock]);

  // A take that is interrupted is thrown away, never marked.
  function halt() {
    silence();
    session.panic();
    hand.releaseAll(performance.now());
    if (taking) events.current = [];
    setClock(undefined);
    miss(undefined);
  }
  const onHalt = useEffectEvent(halt);
  useEffect(() => {
    const before = audio.mode;
    session.setMode('dry');
    const off = preview ? () => {} : midi.onDisconnect(() => onHalt());
    const hide = () => document.hidden && onHalt();
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && onHalt();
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

  async function listen() {
    if (clock) return halt();
    fail('');
    if (!(await prepare(true))) return;
    const clip = session.playClip([...example(score, bpm), ...(band ?? [])]);
    if (!clip) return fail('The tune couldn’t play. Try again.');
    hand.releaseAll(performance.now());
    miss(undefined);
    setClock({ kind: 'listen', start: clip.startsAtMs, end: clip.endsAtMs });
  }
  async function begin() {
    if (clock) return;
    fail('');
    if (!(await prepare(preview))) return;
    const { beats } = score.study;
    const start = band
      ? session.playClip(band, { bpm, beats, countIn: meter, once: true, meter })
          ?.startsAtMs
      : session.startPulse({ bpm, countInBeats: meter, beats, beatsPerBar: meter })
          ?.gridStartMs;
    if (start === undefined) return fail('The beat couldn’t start. Try again.');
    events.current = [];
    setClock({ kind: 'take', start, end: start + (beats * 60000) / bpm });
  }

  function play(input: KeyInput) {
    const event =
      input.event ?? (preview ? previewEvent(input, events.current.length) : undefined);
    if (closed.current || busy || clock?.kind === 'listen' || (timed && !taking)) {
      if (!input.down) hand.release(input.pitch, input.ts);
      return;
    }
    if (taking) {
      if (input.ts > clock.end) return;
      if (event) events.current.push(event);
      if (input.ts >= clock.start - 180) hand.record(input, false);
      return;
    }
    const target = score.steps[hand.cursor];
    if (!target) return;
    if (event) events.current.push(event);
    const t = spent.current;
    // Thinking time counts as practice. A long absence doesn’t.
    if (t.last) t.ms += Math.min(10000, Math.max(0, input.ts - t.last));
    t.last = input.ts;
    if (input.down) {
      // Small notes before this one, and a trill still going, are welcome.
      const before = score.steps[hand.cursor - 1]?.at ?? target.at;
      const right =
        target.keys.includes(input.pitch) ||
        decorates(score, input.pitch, target.at) ||
        decorates(score, input.pitch, before);
      if (!right) misses.current.add(hand.cursor);
      miss(right ? undefined : input.pitch);
    }
    if (hand.play(input, target, preview, lights, true, target.continuing)) {
      miss(undefined);
      if (hand.cursor === score.steps.length)
        finish(
          notesFeedback(score, misses.current),
          events.current[0]?.ts ?? input.ts,
          t.ms
        );
    }
    paint();
  }

  const cursor = clock
    ? Math.max(
        0,
        score.steps.findLastIndex((s) => s.at <= beat)
      )
    : Math.min(hand.cursor, score.steps.length - 1);
  return {
    listen,
    begin,
    play,
    halt,
    busy,
    error: error || issue,
    listening: clock?.kind === 'listen',
    taking,
    count: taking && beat < 0 ? Math.min(meter, Math.ceil(-beat)) : 0,
    beat,
    cursor,
    started: hand.cursor > 0,
    selected: hand.selected,
    targets: hand.targets,
    wrong,
    suspend: () => hand.suspend(performance.now()),
    resume: () => hand.resume(performance.now()),
  };
}
