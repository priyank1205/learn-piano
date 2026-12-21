import {
  useEffect,
  useEffectEvent,
  useMemo,
  useReducer,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { audio, session, useAudioTick, type ClipNote } from '../audio/index.ts';
import { midi, type NormalizedEvent } from '../midi.ts';
import { useLessonSaving, useDailyLesson, useLessonPause } from '../daily/lesson.ts';
import { store } from '../store/index.ts';
import { Rehearsal, type Take } from '../daily/music.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { useAudition } from '../song/useAudition.ts';
import { assess, previewEvent, recordOf, type Result } from './check.ts';
import { clip, excerpt, isolate, type Challenge, type Part } from './music.ts';

export type Round = {
  item: Challenge;
  preview: boolean;
  part: Part;
  bar?: number;
  assisted?: boolean;
  slow?: boolean;
  untimed?: boolean;
};
type Clock = { start: number; end: number; kind: 'listen' | 'hint' | 'compare' | 'test' };
type Report = { take: Take; result: Result; attempt: StudyAttempt; silent: boolean };
type Save = { attempt: StudyAttempt; events: NormalizedEvent[]; origin: number };

export function useEar(round: Round, visitRef: RefObject<string | undefined>) {
  const { item, preview, bar, part } = round;
  const { lesson } = item;
  const exercise = useMemo(() => excerpt(item, part, bar), [item, part, bar]);
  const { steps, study } = exercise;
  const [hand] = useState(() => new Rehearsal());
  const [, paint] = useReducer((n: number) => n + 1, 0);
  const [clock, setClock] = useState<Clock>();
  const [ready, arm] = useState(!lesson.limit);
  const [listens, heard] = useState(0);
  const [slow, slowDown] = useState(!!round.slow);
  const [help, assist] = useState(
    !!round.assisted || !!round.untimed || bar !== undefined || part !== 'full' || slow
  );
  const [show, showKey] = useState(false);
  const [wrong, miss] = useState<number>();
  const daily = useDailyLesson();
  const [paused, pause] = useState(false);
  useLessonPause(paused);
  const [interrupted, abandon] = useState(false);
  const [report, finish] = useState<Report>();
  const [saving, save] = useState(false);
  useLessonSaving(saving);
  const [failed, retry] = useState<Save>();
  const [error, fail] = useState('');
  const { prepare, stop, busy, issue } = useAudition();
  const events = useRef<NormalizedEvent[]>([]);
  const misses = useRef(new Set<number>());
  const guard = useRef(false);
  const time = useRef({ origin: 0, start: 0, ms: 0, last: 0, offset: 0, breakStart: 0 });
  const tick = useAudioTick(!!clock, 30);
  const bpm = slow ? Math.round(item.bpm * 0.72) : item.bpm;
  const needsClick =
    !!lesson.bpm && !round.untimed && bar === undefined && part === 'full';
  const testing = clock?.kind === 'test';
  const beat = clock ? ((tick - clock.start) * bpm) / 60000 : 0;
  const count = testing && beat < 0 ? Math.min(4, Math.ceil(-beat)) : 0;
  const fraction = clock
    ? Math.max(0, Math.min(1, (tick - clock.start) / (clock.end - clock.start)))
    : 0;
  const assisted = help || listens > lesson.limit;
  const cursor = testing
    ? Math.max(
        0,
        steps.findLastIndex((s) => s.at <= beat)
      )
    : Math.min(hand.cursor, steps.length - 1);
  const step = steps[cursor]!;
  const guide =
    show && ready && !clock ? step.keys.filter((k) => !hand.selected.includes(k)) : [];

  function suspend() {
    const t = time.current;
    if (!t.breakStart) t.breakStart = performance.now();
    hand.releaseAll(t.breakStart - t.offset);
    t.last = 0;
  }
  function resume() {
    const t = time.current;
    if (t.breakStart) t.offset += performance.now() - t.breakStart;
    t.breakStart = 0;
    pause(false);
  }
  async function persist(data: Save) {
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
  function complete(test?: Clock) {
    if (guard.current) return;
    guard.current = true;
    const take = hand.take();
    const silent = !take.notes.length;
    const t = time.current;
    const origin = test?.start || t.origin || events.current[0]?.ts || 0;
    const speed = test ? bpm : undefined;
    const result = assess(
      exercise,
      events.current,
      origin,
      store.settings,
      misses.current,
      speed
    );
    const reactionMs =
      !test && t.origin && t.start ? Math.max(0, t.start - t.origin) : undefined;
    const attempt = recordOf(
      exercise,
      result,
      { preview, assisted, listens, bpm: speed, silent },
      Date.now(),
      (test ? test.end - test.start : t.ms) + Math.min(reactionMs ?? 0, 15000),
      reactionMs
    );
    finish({ take, result, attempt, silent });
    if (preview && !silent) daily?.record('practice');
    if (!preview && !silent && events.current.some((e) => e.type === 'on'))
      void persist({ attempt, events: [...events.current], origin });
  }
  function end() {
    if (!clock) return;
    setClock(undefined);
    if (clock.kind === 'test') {
      session.stopPulse();
      hand.releaseAll(clock.end);
      complete(clock);
      return;
    }
    session.stopClip();
    resume();
    if (clock.kind === 'listen') {
      arm(true);
      // Start response latency at the scheduled end of the final
      // sound, never on the click that started the demonstration.
      if (!time.current.start) time.current.origin = clock.end;
    }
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

  function stopPlayback() {
    stop();
    session.stopPulse();
    setClock(undefined);
    resume();
  }
  async function playSound(notes: ClipNote[], kind: Exclude<Clock['kind'], 'test'>) {
    if (clock || busy) return;
    fail('');
    if (!(await prepare(true))) return;
    const played = session.playClip(notes);
    if (!played) {
      fail('Sound couldn’t start. Try again.');
      return;
    }
    suspend();
    if (kind === 'listen') heard((n) => n + 1);
    else assist(true);
    setClock({ start: played.startsAtMs, end: played.endsAtMs, kind });
  }
  function listen() {
    if (clock) {
      stopPlayback();
      return;
    }
    return playSound(clip(exercise.prompt, bpm), 'listen');
  }
  function hint() {
    if (show) {
      showKey(false);
      return;
    }
    assist(true);
    showKey(true);
    if (lesson.id === 'pulse') void playSound(clip(exercise.answer, bpm * 0.72), 'hint');
    else void playSound(isolate(exercise, cursor, bpm), 'hint');
  }
  function compare() {
    const heardNote =
      wrong === undefined ? [] : [{ pitch: wrong, at: 0, duration: 0.52 }];
    const answer = step.keys.map((pitch) => ({
      pitch,
      at: heardNote.length ? 0.94 : 0,
      duration: 0.7,
    }));
    void playSound([...heardNote, ...answer], 'compare');
  }
  function toggleSpeed() {
    slowDown(!slow);
    if (!slow) assist(true);
  }
  async function begin() {
    if (!ready || clock || !needsClick) return;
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
    showKey(false);
    setClock({
      kind: 'test',
      start: pulse.gridStartMs,
      end: pulse.gridStartMs + (study.beats * 60000) / bpm,
    });
  }
  function interrupt() {
    stop();
    session.stopPulse();
    session.panic();
    setClock(undefined);
    if (report) return;
    if (testing) abandon(true);
    suspend();
    pause(true);
    if (ready) assist(true);
  }
  const onPause = useEffectEvent(interrupt);
  useEffect(() => {
    const before = audio.mode;
    session.setMode('dry');
    const off = preview ? () => {} : midi.onDisconnect(() => onPause());
    const hide = () => {
      if (document.hidden) onPause();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onPause();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', esc);
    return () => {
      off();
      session.stopPulse();
      session.stopClip();
      session.panic();
      session.setMode(before);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', esc);
    };
  }, [preview]);

  function play(input: KeyInput) {
    const t = time.current;
    if (
      guard.current ||
      paused ||
      busy ||
      !ready ||
      (!testing && (clock || needsClick))
    ) {
      if (!input.down) hand.release(input.pitch, input.ts - t.offset);
      return;
    }
    if (testing) {
      if (input.ts <= clock.end) {
        if (preview) events.current.push(previewEvent(input, events.current.length));
        else if (input.event) events.current.push(input.event);
        if (input.ts >= clock.start - 180) hand.record(input, assisted);
      }
      return;
    }
    if (input.ts < t.origin) return;
    const target = steps[hand.cursor];
    if (!target) return;
    if (input.event) events.current.push(input.event);
    if (input.down && !t.start) t.start = input.ts;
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
        assisted,
        true,
        target.continuing
      )
    ) {
      miss(undefined);
      showKey(false);
      if (hand.cursor === steps.length) complete();
    }
    paint();
  }
  return {
    exercise,
    hand,
    clock,
    ready,
    listens,
    slow,
    assisted,
    wrong,
    show,
    paused,
    interrupted,
    report,
    saving,
    failed,
    error: error || issue,
    busy,
    prepare,
    bpm,
    needsClick,
    testing,
    beat,
    count,
    fraction,
    cursor,
    step,
    guide,
    resume,
    persist,
    listen,
    hint,
    compare,
    isolatePart: () => playSound(clip(exercise.answer, bpm), 'hint'),
    toggleSpeed,
    begin,
    interrupt,
    play,
  };
}
