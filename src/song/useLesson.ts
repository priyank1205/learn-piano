import { useEffectEvent, useEffect, useReducer, useRef, useState } from 'react';
import { audio, session } from '../audio/index.ts';
import { midi } from '../midi.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { store } from '../store/index.ts';
import type { SongId } from './catalog.ts';
import { clip, lengthOf, type SongVisit } from './score.ts';
import type { Assignment, Attempt } from './mastery.ts';
import { SongFlow } from './flow.ts';

export interface Options {
  song?: SongId;
  stage: number;
  bpm: number;
  preview: boolean;
  review?: number;
  task?: Assignment;
  daily?: (work: Attempt, elapsed: number) => void;
}

function stop() {
  session.stopClip();
  session.stopPulse();
}

/** Queue writes by visit. A replay gets its own recording, even if the last
 * save is still in flight. A failed checkpoint can be retried from memory. */
class Visit {
  private started = Date.now();
  private active = 0;
  private last?: number;
  private id?: string;
  private pending = Promise.resolve();
  private completed = new Set<number>();
  private ended = false;

  pause() {
    this.last = undefined;
  }
  play(ts: number) {
    if (this.last !== undefined)
      this.active += Math.max(0, Math.min(ts - this.last, 10000));
    this.last = ts;
  }
  save(flow: SongFlow) {
    if (flow.result === 'part') this.completed.add(flow.stage);
    const data: SongVisit = {
      id: flow.song,
      completed: [...this.completed],
      bpm: flow.bpm,
      performance: flow.task ? undefined : flow.performance,
      work: flow.attempt,
    };
    this.ended = !!data.performance || !!data.work;
    const elapsed = this.active;
    const write = this.pending.then(async () => {
      this.id = await store.saveSong(data, this.started, elapsed, this.id);
    });
    this.pending = write.catch(() => {});
    return write;
  }
  get elapsed() {
    return this.active;
  }
  get finished() {
    return this.ended;
  }
}

export function useLesson({ song, stage, bpm, preview, review, task, daily }: Options) {
  const [flow] = useState(() => {
    const lesson = new SongFlow(stage, bpm, preview, task?.song ?? song);
    if (task) lesson.train(task);
    else if (review !== undefined) lesson.isolate(review);
    return lesson;
  });
  const [, update] = useReducer((i) => i + 1, 0);
  const [now, setNow] = useState(0);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const save = {
    idle: '',
    saving: 'Saving…',
    saved: 'Saved on this device',
    error: 'Couldn’t save. Check your storage and try again.',
  }[status];
  const visit = useRef<Visit | null>(null);

  function checkpoint() {
    if (
      flow.task &&
      (flow.result !== 'performance' || !flow.performance?.take.notes.length)
    )
      return;
    if ((preview && !daily) || (flow.result !== 'performance' && flow.result !== 'part'))
      return;
    const current = visit.current;
    if (!current) return;
    if (daily) {
      if (flow.attempt) daily(flow.attempt, current.elapsed);
      return;
    }
    setStatus('saving');
    void current.save(flow).then(
      () => setStatus('saved'),
      () => setStatus('error')
    );
  }
  function key(input: KeyInput) {
    if (flow.waiting) {
      if (!input.down) flow.hand.release(input.pitch, input.ts);
      return;
    }
    if (!preview || daily) {
      if (!visit.current || visit.current.finished) visit.current = new Visit();
      visit.current.play(input.ts);
    }
    const clock = flow.clock;
    flow.key(input);
    if (clock && !flow.clock) stop();
    if (flow.result) checkpoint();
    update();
  }
  function act(fn: () => void) {
    return () => {
      fn();
      update();
    };
  }
  function jump(index: number) {
    stop();
    setError('');
    if (flow.task) {
      setStatus('idle');
      flow.train({ ...flow.task, bpm: flow.bpm });
    } else flow.open(index);
    update();
  }
  function listen() {
    stop();
    setError('');
    if (flow.clock?.kind === 'demo') {
      flow.setClock();
    } else {
      const result = session.playClip(clip(flow.steps, flow.bpm));
      if (result) {
        flow.heard();
        flow.setClock({ kind: 'demo', start: result.startsAtMs, end: result.endsAtMs });
      } else {
        flow.setClock();
        setError('Sound couldn’t start. Try again.');
      }
    }
    update();
  }
  function pulse() {
    stop();
    setError('');
    if (flow.clock?.kind === 'pulse') {
      flow.setClock();
      update();
      return;
    }
    const { meter } = flow.piece;
    const length = lengthOf(flow.steps);
    const plan = session.startPulse({
      bpm: flow.bpm,
      countInBeats: flow.countInBeats,
      beats: length,
      beatsPerBar: meter,
      pickupBeats: flow.pickupBeats,
    });
    if (!plan) {
      flow.setClock();
      setError('The click couldn’t start. Try playing at your pace.');
      update();
      return;
    }
    if (flow.full) flow.start(plan.gridStartMs, store.settings.splitPoint);
    else {
      flow.beginPulse(plan.gridStartMs, length);
    }
    update();
  }
  function pause() {
    if (flow.paused || flow.result === 'performance' || flow.result === 'incomplete')
      return;
    stop();
    session.panic();
    visit.current?.pause();
    flow.pause();
    update();
  }
  const interrupt = useEffectEvent(pause);
  const onFinished = useEffectEvent(checkpoint);
  useEffect(() => {
    const previous = audio.mode;
    session.setMode('dry');
    const disconnect = preview ? () => {} : midi.onDisconnect(() => interrupt());
    const hidden = () => {
      if (document.hidden) interrupt();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.repeat) interrupt();
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('keydown', escape);
    return () => {
      stop();
      session.panic();
      session.setMode(previous);
      disconnect();
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('keydown', escape);
    };
  }, [flow, preview]);
  const clock = flow.clock;
  useEffect(() => {
    if (!clock) return;
    let frame = 0;
    let last = 0;
    function tick(ts: number) {
      if (!clock || flow.clock !== clock) return;
      if (ts >= clock.end) {
        stop();
        if (clock.kind === 'timed' || clock.kind === 'ring') {
          if (clock.kind === 'timed') flow.finishTimed();
          else flow.finishFree();
          onFinished();
        }
        flow.setClock();
        update();
        return;
      }
      if (ts - last > 35) {
        setNow(ts);
        last = ts;
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [clock, flow]);
  const { result, paused } = flow;
  useEffect(() => {
    if (paused || clock || (result !== 'part' && result !== 'change')) return;
    const timeout = window.setTimeout(() => {
      flow.next();
      update();
    }, 1400);
    return () => window.clearTimeout(timeout);
  }, [flow, result, paused, clock]);
  const beatMs =
    clock?.kind === 'pulse'
      ? (clock.end - clock.start) / lengthOf(flow.steps)
      : flow.beatMs;
  const unit = flow.steps.some((s) => !Number.isInteger(s.duration)) ? 2 : 1;
  const beat = clock
    ? Math.max(
        -flow.countInBeats,
        Math.floor(((now - clock.start) * unit) / beatMs) / unit
      )
    : 0;
  return { flow, act, key, beat, jump, pause, pulse, listen, save, status, error };
}
