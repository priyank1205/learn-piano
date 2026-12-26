import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { audio, session, useAudioTick } from '../audio/index.ts';
import { midi } from '../midi.ts';
import { useAudition } from '../song/useAudition.ts';
import { beatMs, check } from './measure.ts';

interface Run {
  /** The first graded click, before anything is allowed for. */
  start: number;
  beats: number;
  end: number;
}

/** One round of tapping: a count-in, then a click for every tap. */
export function useTaps(preview: boolean, done: (times: number[], run: Run) => void) {
  const { prepare, busy, issue } = useAudition();
  const [run, setRun] = useState<Run>();
  const [heard, hear] = useState(0);
  const [error, fail] = useState('');
  const times = useRef<number[]>([]);
  const tick = useAudioTick(!!run, 30);
  const beat = run ? Math.floor((tick - run.start) / beatMs) : 0;

  function stop() {
    session.stopPulse();
    setRun(undefined);
    hear(0);
  }
  const onStop = useEffectEvent(() => {
    if (!run) return;
    stop();
    fail('That round was interrupted. Start the click again when you’re ready.');
  });
  const onEnd = useEffectEvent(() => {
    const finished = run!;
    stop();
    done(times.current, finished);
  });
  useEffect(() => {
    if (!run) return;
    const timer = window.setTimeout(
      () => onEnd(),
      Math.max(0, run.end - performance.now())
    );
    return () => window.clearTimeout(timer);
  }, [run]);

  function tap(ts: number) {
    // Before the count-in ends, only a tap that belongs to the first click counts.
    if (!run || ts < run.start - beatMs / 2 || ts > run.end) return;
    times.current.push(ts);
    hear(times.current.length);
  }
  const onTap = useEffectEvent(tap);
  useEffect(() => {
    if (preview) return;
    return midi.subscribe(
      (e) => e.type === 'on' && e.portId === midi.connectedInput?.id && onTap(e.ts)
    );
  }, [preview]);
  useEffect(() => {
    const before = audio.mode;
    session.setMode('dry');
    const off = preview ? () => {} : midi.onDisconnect(() => onStop());
    const hide = () => document.hidden && onStop();
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && onStop();
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', escape);
    return () => {
      off();
      session.stopPulse();
      session.setMode(before);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', escape);
    };
  }, [preview]);

  async function begin(beats: number) {
    if (run) return;
    fail('');
    if (!(await prepare(preview))) return;
    const pulse = session.startPulse({
      bpm: check.bpm,
      countInBeats: check.countIn,
      beats,
    });
    if (!pulse) return fail('The click couldn’t start. Try again.');
    times.current = [];
    hear(0);
    // Measure against the click itself, not against what an earlier check allowed.
    const start = pulse.gridStartMs - session.shiftMs;
    setRun({ start, beats, end: start + beats * beatMs });
  }
  return {
    begin,
    stop,
    tap,
    busy,
    error: error || issue,
    running: !!run,
    heard,
    beat,
    count: run && beat < 0 ? check.countIn + beat + 1 : 0,
  };
}
