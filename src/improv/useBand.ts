import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { audio, session, useAudioTick } from '../audio/index.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { midi } from '../midi.ts';
import { useAudition } from '../song/useAudition.ts';
import { clip, score, type Hit, type Score, type Setup } from './score.ts';
import type { Take } from './path.ts';
import { Capture, type Recording } from './take.ts';

type Mode = 'live' | 'demo' | 'replay' | 'solo' | 'compare';
type Clock = { mode: Mode; start: number; from: number; end: number; pulse: number };
export function useBand(
  s: Setup,
  music: Score,
  preview: boolean,
  done: (r: Recording) => void
) {
  const { busy, issue, prepare, stop } = useAudition();
  const [clock, set] = useState<Clock>();
  const [paused, pauseAt] = useState<number>();
  const [message, notify] = useState('');
  const capture = useRef(new Capture());
  const current = useRef<Clock | undefined>(undefined);
  const tick = useAudioTick(!!clock, 32);
  const { beats, meter } = music;
  const unit = 60000 / s.tempo;
  const beat = clock
    ? Math.max(clock.from - meter, (tick - clock.start) / clock.pulse + clock.from)
    : (paused ?? 0);
  const counting = !!clock && beat < clock.from;
  const index = Math.max(
    0,
    Math.min(s.bars - 1, Math.floor((counting ? clock.from : beat) / meter))
  );
  const live = clock?.mode === 'live';

  function halt() {
    current.current = undefined;
    stop();
    set(undefined);
    session.panic();
  }
  function reset() {
    halt();
    pauseAt(undefined);
    notify('');
  }
  function pause() {
    const c = current.current;
    if (c?.mode === 'live') {
      const pos = Math.max(c.from, c.from + (performance.now() - c.start) / unit);
      const from = Math.min(beats - meter, Math.floor(pos / meter) * meter);
      capture.current.rewind(from);
      pauseAt(from);
    }
    halt();
  }
  async function start(
    mode: Mode,
    notes: Hit[] = [],
    from = 0,
    to = beats,
    speed = 1,
    other?: Take
  ) {
    halt();
    notify('');
    const record = mode === 'live';
    if (!(await prepare(!record || preview))) return;
    session.setMode('dry');
    const m = other ? score(other.setup) : music;
    const tempo = (other?.setup.tempo ?? s.tempo) * speed;
    const tracks =
      mode === 'solo'
        ? notes
        : [
            ...m.backing,
            ...m.calls,
            ...(mode === 'demo' ? m.example : (other?.notes ?? notes)),
          ];
    const parts = clip(tracks, tempo, from, to);
    if (!record && !parts.length) {
      notify('This section is silent. Try another group of bars.');
      return;
    }
    const player = session.playClip(
      parts,
      record
        ? { bpm: s.tempo, countIn: meter, beats: beats - from, once: true, meter }
        : undefined
    );
    if (!player) {
      notify('Couldn’t start the piano. Please try again.');
      return;
    }
    const start = player.startsAtMs;
    if (record && !from) {
      capture.current = new Capture();
      capture.current.started = start;
    }
    const pulse = 60000 / tempo;
    const next = { mode, start, from, pulse, end: start + (to - from) * pulse };
    current.current = next;
    pauseAt(undefined);
    set(next);
  }
  const finish = useEffectEvent((c: Clock) => {
    if (current.current !== c) return;
    halt();
    if (c.mode === 'live') {
      const data = capture.current.finish(beats);
      if (data.notes.length) done(data);
      else notify('No notes yet. Wait for the count to end, then tap a piano key.');
    }
  });
  useEffect(() => {
    if (!clock) return;
    const id = window.setTimeout(
      () => finish(clock),
      Math.max(0, clock.end - performance.now())
    );
    return () => window.clearTimeout(id);
  }, [clock]);
  const interrupt = useEffectEvent((lost: boolean) => {
    if (lost && preview) return;
    pause();
    if (lost)
      notify('Keyboard disconnected. Reconnect to resume or reset to play on screen.');
  });
  useEffect(() => {
    const before = audio.mode;
    session.setMode('dry');
    const hide = () => {
      if (document.hidden) interrupt(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') interrupt(false);
    };
    const unsubscribe = midi.onDisconnect(() => interrupt(true));
    window.addEventListener('keydown', esc);
    document.addEventListener('visibilitychange', hide);
    return () => {
      unsubscribe();
      window.removeEventListener('keydown', esc);
      document.removeEventListener('visibilitychange', hide);
      session.panic();
      session.setMode(before);
    };
  }, []);
  function play(input: KeyInput) {
    const c = current.current;
    if (c?.mode !== 'live' || input.ts < c.start) return;
    capture.current.push(input, c.from + (input.ts - c.start) / unit, beats);
  }
  return {
    play,
    start,
    halt,
    pause,
    reset,
    prepare,
    busy,
    issue: message || issue,
    mode: clock?.mode,
    live,
    beat,
    index,
    counting,
    paused,
  };
}
export type Band = ReturnType<typeof useBand>;
