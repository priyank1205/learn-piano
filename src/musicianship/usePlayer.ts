import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { audio, session, useAudioTick, type ClipNote } from '../audio/index.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { midi, useMidiState } from '../midi.ts';
import { useAudition } from '../song/useAudition.ts';
import { store } from '../store/index.ts';
import { model, tempo, type Passage, type Take } from './music.ts';
import { Line, pulse, type Mode } from './player.ts';

type Run = {
  label: string;
  start: number;
  end?: number;
  line?: Line;
  after?: () => void;
};
export function usePlayer(onTake?: (mode: Mode, take: Take) => void) {
  const { issue, busy, stop, prepare } = useAudition();
  const input = useMidiState().connectedInput;
  const [warning, warn] = useState('');
  const [run, set] = useState<Run>();
  const current = useRef<Run | undefined>(undefined);
  const tick = useAudioTick(!!run, 45);
  const [, paint] = useState(0);
  function halt() {
    current.current = undefined;
    set(undefined);
    stop();
  }
  function start(r: Run) {
    current.current = r;
    set(r);
  }
  async function hear(label: string, notes: ClipNote[], after?: () => void) {
    halt();
    warn('');
    if (!(await prepare(true))) return;
    const clip = session.playClip(notes);
    if (!clip) {
      warn('The piano couldn’t play. Try starting sound again.');
      return;
    }
    start({ label, start: clip.startsAtMs, end: clip.endsAtMs + 80, after });
  }
  async function listen(p: Passage, mode: Mode) {
    halt();
    warn('');
    const port = input?.id;
    if (!(await prepare(!port))) return;
    if (port !== midi.connectedInput?.id) {
      warn('The keyboard changed. Start a fresh take.');
      return;
    }
    const live = mode === 'live';
    const clock = live
      ? session.playClip(model(p, 'bed'), {
          bpm: tempo,
          beats: p.length,
          countIn: 4,
          meter: 4,
          once: true,
        })
      : null;
    if (live && !clock) {
      warn('Couldn’t start the backing. Try again.');
      return;
    }
    const origin = clock?.startsAtMs ?? performance.now();
    start({
      label: 'Your turn',
      start: origin,
      end: live ? origin + p.length * pulse : undefined,
      line: new Line(p, mode, origin, port),
    });
  }
  function finish(r: Run) {
    if (current.current !== r) return;
    halt();
    if (r.line) {
      const take = r.line.finish(store.settings);
      if (take) onTake?.(r.line.mode, take);
      else warn('No notes after the count. Try a slow sketch first.');
    } else r.after?.();
  }
  function play(input: KeyInput) {
    const r = current.current;
    if (!r?.line) return;
    if (r.line.push(input)) finish(r);
    else paint((i) => i + 1);
  }
  const ended = useEffectEvent(finish);
  const interrupt = useEffectEvent((message: string) => {
    halt();
    warn(message);
  });
  useEffect(() => {
    if (run?.end === undefined) return;
    const timer = window.setTimeout(
      () => ended(run),
      Math.max(0, run.end - performance.now())
    );
    return () => window.clearTimeout(timer);
  }, [run]);
  useEffect(() => {
    const prior = audio.mode;
    session.setMode('dry');
    const hide = () => {
      if (document.hidden) interrupt('Paused. Your completed steps are safe.');
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') interrupt('Paused. Start a new try when ready.');
    };
    const off = midi.subscribeState(() => {
      const line = current.current?.line;
      if (line?.port && line.port !== midi.connectedInput?.id)
        interrupt('MIDI disconnected. Reconnect or use the screen piano for a sketch.');
    });
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', esc);
    return () => {
      off();
      session.setMode(prior);
      window.removeEventListener('keydown', esc);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  return {
    run,
    input,
    busy,
    issue: warning || issue,
    prepare,
    halt,
    hear,
    listen,
    play,
    beat: run ? (tick - run.start) / pulse : 0,
  };
}
export type Player = ReturnType<typeof usePlayer>;
