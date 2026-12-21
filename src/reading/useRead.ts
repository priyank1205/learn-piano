import {
  useEffect,
  useEffectEvent,
  useMemo,
  useReducer,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { audio, session, useAudioTick } from '../audio/index.ts';
import { midi, type NormalizedEvent } from '../midi.ts';
import { useLessonSaving, useDailyLesson, useLessonPause } from '../daily/lesson.ts';
import { store } from '../store/index.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { Rehearsal, type Take } from '../daily/music.ts';
import { useAudition } from '../song/useAudition.ts';
import type { Round } from './Reading.tsx';
import { arrangement, example } from './music.ts';
import {
  barOf,
  passesRead,
  notesFeedback,
  timedFeedback,
  type Feedback,
} from './check.ts';

type Clock = { kind: 'listen' | 'pulse'; start: number; end: number };
type Saved = { attempt: StudyAttempt; events: NormalizedEvent[]; origin: number };
export type Report = {
  feedback: Feedback;
  take: Take;
  pass: boolean;
  silent: boolean;
  timed: boolean;
};
function stop() {
  session.stopPulse();
  session.stopClip();
}

// Each mount owns exactly one score and attempt. Replays and changes of
// hand start a new, assisted attempt. Only a new page can be a first read.
export function useRead(round: Round, visitRef: RefObject<string | undefined>) {
  const { page, preview, fresh, part, bar } = round;
  const score = useMemo(() => arrangement(page, part, bar), [page, part, bar]);
  const [hand] = useState(() => new Rehearsal());
  const [, paint] = useReducer((n: number) => n + 1, 0);
  const [bpm, tempo] = useState(round.bpm);
  const [wrong, miss] = useState<number>();
  const [abandoned, abandon] = useState(false);
  const daily = useDailyLesson();
  const [paused, pause] = useState(false);
  useLessonPause(paused);
  const [clock, setClock] = useState<Clock>();
  const [report, finish] = useState<Report>();
  const [saving, save] = useState(false);
  useLessonSaving(saving);
  const [failed, retry] = useState<Saved>();
  const [error, fail] = useState('');
  const { busy, issue, prepare, stop: cancel } = useAudition();
  const events = useRef<NormalizedEvent[]>([]);
  const misses = useRef(new Set<number>());
  const guard = useRef(false);
  const elapsed = useRef({ last: 0, ms: 0, since: 0, offset: 0 });
  const tick = useAudioTick(!!clock, 30);
  const beat = clock ? ((tick - clock.start) * bpm) / 60000 : 0;
  const listening = clock?.kind === 'listen';
  const running = clock?.kind === 'pulse';
  const needsPulse = fresh && !preview && page.level.bpm > 0;
  const count = running && beat < 0 ? Math.min(page.meter, Math.ceil(-beat)) : 0;
  const cursor = clock
    ? Math.max(
        0,
        score.steps.findLastIndex((step) => step.at <= beat)
      )
    : Math.min(hand.cursor, score.steps.length - 1);
  const step = score.steps[cursor]!;
  const position = clock
    ? Math.max(0, Math.min(score.bars - 1, Math.floor(beat / page.meter))) + score.start
    : barOf(score, cursor);

  async function persist(data: Saved) {
    save(true);
    retry(undefined);
    try {
      if (daily) {
        await daily.write(data.attempt, data.events, data.origin);
        daily.record(data.attempt.result);
        return;
      }
      visitRef.current = await store.saveStudy(
        data.attempt,
        data.events,
        data.origin,
        visitRef.current
      );
    } catch {
      retry(data);
    } finally {
      save(false);
    }
  }
  function complete(feedback: Feedback, pulse?: Clock) {
    if (guard.current) return;
    guard.current = true;
    const take = hand.take();
    const silent = !take.notes.length;
    const pass = passesRead(score, feedback, {
      preview,
      fresh,
      silent,
      bpm: pulse ? bpm : undefined,
    });
    finish({ feedback, take, pass, silent, timed: !!pulse });
    if (preview && !silent) daily?.record(feedback.clear ? 'practice' : 'retry');
    if (preview || silent || !events.current.some((e) => e.type === 'on')) return;
    const { accuracy, pulse: timing, focus, trouble } = feedback;
    const attempt: StudyAttempt = {
      key: 'reading/' + page.level.id,
      ts: Date.now(),
      ms: pulse ? pulse.end - pulse.start : elapsed.current.ms,
      mode: !fresh ? 'guided' : pulse ? 'timed' : 'independent',
      bpm: pulse ? bpm : undefined,
      result: pass ? 'pass' : fresh && !feedback.clear ? 'retry' : 'practice',
      trouble,
      reading: {
        id: page.level.id,
        seed: page.seed,
        phrase: page.phrase,
        accuracy,
        pulse: timing,
        focus,
        bar: trouble === undefined ? undefined : barOf(score, trouble),
      },
    };
    void persist({
      attempt,
      events: [...events.current],
      origin: pulse?.start ?? events.current[0]!.ts,
    });
  }
  function suspend() {
    const t = elapsed.current;
    if (!t.since) t.since = performance.now();
    hand.releaseAll(t.since - t.offset);
    t.last = 0;
  }
  function resume() {
    const t = elapsed.current;
    if (t.since) t.offset += performance.now() - t.since;
    t.since = 0;
    pause(false);
  }
  function end() {
    stop();
    setClock(undefined);
    if (!clock) return;
    if (listening) {
      resume();
      return;
    }
    hand.releaseAll(clock.end);
    complete(
      preview
        ? {
            accuracy: 0,
            clear: false,
            cue: 'Compare the two recordings. Listen for a steady beat.',
          }
        : timedFeedback(score, bpm, clock.start, events.current, store.settings),
      clock
    );
  }
  const onEnd = useEffectEvent(end);
  useEffect(() => {
    if (!clock) return;
    const timer = window.setTimeout(
      () => onEnd(),
      Math.max(0, clock.end - performance.now())
    );
    return () => window.clearTimeout(timer);
  }, [clock]);

  async function listen() {
    if (listening) {
      end();
      return;
    }
    fail('');
    if (!(await prepare(true))) return;
    const clip = session.playClip(example(score, bpm));
    if (!clip) {
      fail('The example couldn’t play. Try again.');
      return;
    }
    suspend();
    setClock({ kind: 'listen', start: clip.startsAtMs, end: clip.endsAtMs });
  }
  async function begin() {
    fail('');
    if (!(await prepare(preview))) return;
    const pulse = session.startPulse({
      bpm,
      countInBeats: page.meter,
      beats: score.study.beats,
      beatsPerBar: page.meter,
    });
    if (!pulse) {
      fail('The pulse couldn’t start. Try again.');
      return;
    }
    setClock({
      kind: 'pulse',
      start: pulse.gridStartMs,
      end: pulse.gridStartMs + (score.study.beats * 60000) / bpm,
    });
  }
  function interrupt() {
    cancel();
    stop();
    session.panic();
    if (!report) {
      suspend();
      miss(undefined);
      pause(true);
      if (running) abandon(true);
      setClock(undefined);
    }
  }
  const onPause = useEffectEvent(interrupt);
  useEffect(() => {
    const before = audio.mode;
    session.setMode('dry');
    const off = preview ? () => {} : midi.onDisconnect(() => onPause());
    function hide() {
      if (document.hidden) onPause();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') onPause();
    }
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', escape);
    return () => {
      off();
      stop();
      session.panic();
      session.setMode(before);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', escape);
    };
  }, [preview]);

  function play(input: KeyInput) {
    const t = elapsed.current;
    if (guard.current || paused || listening || busy || (needsPulse && !running)) {
      if (!input.down) hand.release(input.pitch, input.ts - t.offset);
      return;
    }
    if (running) {
      if (input.ts <= clock.end) {
        if (input.event) events.current.push(input.event);
        if (input.ts >= clock.start - 180) hand.record(input, false);
      }
      return;
    }
    const target = score.steps[hand.cursor];
    if (!target) return;
    if (input.event) events.current.push(input.event);
    if (t.last) t.ms += Math.min(10000, Math.max(0, input.ts - t.last));
    t.last = input.ts;
    if (input.down) {
      const correct = target.keys.includes(input.pitch);
      if (!correct) misses.current.add(hand.cursor);
      miss(correct ? undefined : input.pitch);
    }
    if (
      hand.play(
        { ...input, ts: input.ts - t.offset },
        target,
        preview,
        !fresh,
        true,
        target.continuing
      )
    ) {
      miss(undefined);
      if (hand.cursor === score.steps.length)
        complete(notesFeedback(score, misses.current));
    }
    paint();
  }

  return {
    score,
    hand,
    bpm,
    tempo,
    wrong,
    paused,
    abandoned,
    clock,
    report,
    saving,
    failed,
    persist,
    error: error || issue,
    busy,
    prepare,
    beat,
    listening,
    running,
    needsPulse,
    count,
    cursor,
    step,
    position,
    interrupt,
    resume,
    begin,
    listen,
    play,
  };
}
