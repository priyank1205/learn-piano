import { Guide } from '../teaching/Classroom.tsx';
import { correction } from '../teaching/lesson.ts';
import { techniqueLesson } from '../teaching/technique.ts';
import {
  useState,
  useMemo,
  useRef,
  useEffect,
  useEffectEvent,
  useReducer,
  type CSSProperties,
  type RefObject,
} from 'react';
import { audio, session, useAudioTick } from '../audio/index.ts';
import { midi, useMidiState, type NormalizedEvent } from '../midi.ts';
import { store } from '../store/index.ts';
import Instrument, { type KeyInput } from '../first/Instrument.tsx';
import Icon from '../Icon.tsx';
import { useAudition } from '../song/useAudition.ts';
import { piece } from '../song/catalog.ts';
import { keyboardFor } from '../curriculum/check.ts';
import { names } from '../curriculum/patterns.ts';
import { Rehearsal, clipLength, type Take } from '../daily/music.ts';
import type { WriteStudy } from '../daily/lesson.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import {
  freeCheck,
  timedCheck,
  releaseShare,
  countInWindow,
  type Result,
} from './check.ts';
import {
  saveAttempt,
  attempts,
  nextTempo,
  progressFor,
  type Ease,
  type Attempt,
} from './plan.ts';
import {
  nextLesson,
  rhythm,
  movementFor,
  detail,
  projects,
  type Lesson,
} from './course.ts';
import { recordUrl, selectionFor } from '../performance/plan.ts';
import type { Place } from '../song/skills/progress.ts';
import { fromBar } from './passage.ts';
import { PracticeTools, PulseGuide } from './Studio.tsx';
import { toolsFor, type Practice } from './practice.ts';
import { compactColumns, fingerCue, turnCue, sample, type Exercise } from './music.ts';
import Hands from './Hands.tsx';
import { BodyCheck } from './BodyCheck.tsx';
import { forLesson, movementUrl } from './movement.ts';
import '../first/first.css';
import '../curriculum/studio.css';
import './technique.css';

interface Props {
  lesson: Lesson;
  preview: boolean;
  visitRef?: RefObject<string | undefined>;
  leave: (ms: number, stop?: boolean) => void;
  daily?: WriteStudy;
  source?: Place;
  returnTo?: { href: string; title: string };
}
type Mode = 'guided' | 'independent' | 'timed';
type Round = { work?: Practice; bpm: number; mode: Mode; repair?: number; lap?: number };
type Completed = {
  take: Take;
  result: Result;
  raw: NormalizedEvent[];
  start: number;
  ms: number;
  ts: number;
  round: Round;
};
type Clock = { start: number; end: number; demo: boolean };
function stop() {
  session.stopClip();
  session.stopPulse();
  session.panic();
}

export function Apply({ lesson, source }: { lesson: Lesson; source?: Place }) {
  const project = projects[lesson.chapter];
  if (!project) return null;
  const place = source ?? project;
  const original = project.song === place.song && project.bar === place.bar;
  const link =
    source && !(original && source.compact && source.side === project.side)
      ? recordUrl({ ...selectionFor(source, 0), part: source.side ?? 'together' })
      : '#/portfolio?technique=' + encodeURIComponent(lesson.id);
  return (
    <a className="tc-apply" href={link}>
      <Icon name="song" size={22} />
      <span>
        <b>
          Play {piece(place.song).title} · Bar {place.bar}
        </b>
        <small>
          {original
            ? project.goal
            : (source?.side ? 'Return to the ' + source.side + ' hand. ' : '') +
              'Record the bar slowly and listen for an even pulse through the change.'}
        </small>
      </span>
      <Icon name="arrow" />
    </a>
  );
}

export default function Session({
  lesson,
  preview,
  visitRef,
  leave,
  daily,
  source,
  returnTo,
}: Props) {
  const [initial] = useState(() => {
    const now = Date.now();
    const past = attempts(store.sessions, now);
    return {
      ...progressFor(lesson, past, now),
      passed: new Set(
        past.filter((a) => a.result === 'pass').map((a) => a.technique.lesson)
      ),
    };
  });
  const [round, play] = useState<Round>({
    mode: initial.done && !initial.retry ? 'independent' : 'guided',
    bpm:
      daily && lesson.exercise.bpm
        ? Math.min(initial.speed, lesson.exercise.bpm)
        : initial.speed,
  });
  const [history, remember] = useState(initial.history);
  const [revision, renew] = useState(0);
  const [completed, finish] = useState<Completed>();
  const [ease, setEase] = useState<Ease>();
  const [saving, wait] = useState(false);
  const [failed, failedSave] = useState<Attempt>();
  const [total, add] = useState(0);
  const [problem, report] = useState('');
  const [repairDone, repaired] = useState(false);
  const work = round.work;
  const ex = work?.music ?? lesson.exercise;
  const next = useMemo(
    () => nextLesson(lesson, preview ? new Set<string>() : initial.passed),
    [lesson, preview, initial]
  );
  const device = useMidiState();
  const { prepare, busy, issue } = useAudition();
  function reset(r: Round) {
    stop();
    if (lesson.studio) window.scrollTo(0, 0);
    finish(undefined);
    setEase(undefined);
    play(r);
    renew((n) => n + 1);
    failedSave(undefined);
    report('');
    repaired(false);
  }
  async function persist(a: Attempt, r: Completed) {
    wait(true);
    failedSave(undefined);
    try {
      const id = daily
        ? await daily(a, r.raw, r.start)
        : await store.saveStudy(a, r.raw, r.start, visitRef?.current);
      if (visitRef) visitRef.current = id;
      remember((h) => [a, ...h]);
    } catch {
      failedSave(a);
    } finally {
      wait(false);
    }
  }
  function reflect(value: Ease) {
    if (!completed || ease || saving) return;
    setEase(value);
    const { result, ts, ms, round: r, take } = completed;
    if (preview || work) return;
    const data = {
      lesson: lesson.id,
      take,
      ease: value,
      message: result.message,
      ...result.stats,
    };
    void persist(
      saveAttempt(lesson, data, result.result, r.mode, result.trouble, r.bpm, ms, ts),
      completed
    );
  }
  const exit = (
    <button
      className="quiet"
      disabled={saving}
      onClick={() => leave(total, ease === 'stop')}
    >
      <Icon name="previous" size={15} />
      {daily ? (completed ? 'Finish warm-up' : 'Skip warm-up') : 'Technique'}
    </button>
  );
  if (!completed && !repairDone)
    return (
      <Player
        key={revision}
        revisit={revision === 0 ? initial.last?.trouble : undefined}
        passed={initial.done}
        lesson={
          work ? { ...lesson, exercise: ex, title: work.name, focus: work.cue } : lesson
        }
        round={round}
        preview={preview}
        daily={!!daily}
        leave={() => leave(total)}
        rest={() => leave(total, true)}
        reset={reset}
        complete={(data) => {
          if (data.round.repair !== undefined) {
            if (!data.take.corrections && data.round.lap === 1) {
              repaired(true);
              return;
            }
            reset({ ...data.round, lap: data.take.corrections ? 0 : 1 });
            return;
          }
          finish(data);
          add((t) => t + data.ms);
        }}
      />
    );
  if (!completed)
    return (
      <div className="study tc">
        <div className="study-top">{exit}</div>
        <section className="study-end">
          <small className="tc-label">Two clean loops · Practice only</small>
          <h1>Reconnect the phrase</h1>
          <p>
            Rest your hands for a moment. Return to the beginning when you feel ready.
          </p>
          <button
            className="primary"
            onClick={() => reset({ bpm: round.bpm, mode: 'guided' })}
          >
            Play the full pattern <Icon name="arrow" />
          </button>
        </section>
      </div>
    );
  const { take, result, round: done } = completed;
  const { stats, trouble } = result;
  const silent = !take.notes.length;
  const easy = ease === 'easy';
  const pass = result.result === 'pass' && easy && !preview && !work;
  const timed = done.mode === 'timed';
  const tense = ease === 'tense';
  const rest = ease === 'stop';
  const control =
    easy && !preview && !work && lesson.studio
      ? progressFor(lesson, history, completed.ts).control
      : undefined;
  const speed =
    control?.speed ??
    nextTempo(
      done.bpm,
      ex.bpm,
      tense || trouble !== undefined || result.result === 'retry',
      timed && !work
    );
  const goTimed = async () => {
    if (!device.connectedInput) {
      report('Reconnect your keyboard to try the click.');
      return;
    }
    if (await prepare(false)) reset({ bpm: speed, mode: 'timed', work });
  };
  const returning = initial.done;
  const back = () => leave(total, rest);
  return (
    <div className="study tc">
      <div className="study-top">
        {exit}
        <span>{lesson.title}</span>
      </div>
      <section className="study-end tc-end">
        <small className="tc-label">
          {work
            ? work.name + ' · Rehearsal only'
            : preview
              ? 'Screen preview · No MIDI credit'
              : saving
                ? 'Saving…'
                : failed
                  ? 'Save interrupted'
                  : ease
                    ? 'Saved on this device'
                    : silent
                      ? 'No notes received'
                      : 'Before you save'}
        </small>
        <h1>
          {silent
            ? 'Let’s check the connection'
            : !ease
              ? 'How did that feel?'
              : rest
                ? 'Stop here for today'
                : tense
                  ? 'Take a break'
                  : work && trouble === undefined
                    ? 'Put it back together'
                    : pass
                      ? 'A clean pass'
                      : trouble !== undefined
                        ? 'One small repair'
                        : preview
                          ? 'Pattern complete'
                          : 'Notes in place'}
        </h1>
        <p role="status">
          {silent
            ? 'Start after the count-in. Check that the MIDI indicator is connected.'
            : !ease
              ? work
                ? 'Did that change feel easy enough to put back into the original pattern?'
                : lesson.check
              : rest
                ? 'Stop playing if you feel pain. If symptoms persist, seek advice from a qualified health professional.'
                : tense
                  ? 'Let your hands rest. Next time, try this at your own pace. ' +
                    movementFor(lesson)
                  : work && trouble === undefined
                    ? 'Return to the original pattern. Keep the same ease around that change.'
                    : preview && !take.corrections
                      ? 'You found all the keys. Use MIDI for timing checks and saved progress.'
                      : result.message}
        </p>
        {!silent && !ease && (
          <>
            <div className="tc-row tc-center">
              <button className="primary" onClick={() => reflect('easy')}>
                Comfortable
              </button>
              <button onClick={() => reflect('tense')}>A little tense</button>
              <button onClick={() => reflect('stop')}>Pain · Stop</button>
            </div>
            <small>
              {work
                ? 'This rehearsal doesn’t change your lesson history.'
                : preview
                  ? 'Check in with your hands before you continue.'
                  : 'Choose how it felt to save your take. Only comfortable checks earn a pass.'}
            </small>
          </>
        )}
        {failed && (
          <p role="alert">
            Couldn’t save your take.{' '}
            <button disabled={saving} onClick={() => void persist(failed, completed)}>
              Retry save
            </button>
          </p>
        )}
        {easy && trouble !== undefined && !work && done.repair === undefined && (
          <Guide
            id={'technique/' + lesson.id}
            auto={false}
            preview={preview}
            problem={{ at: trouble, evidence: result.message }}
            cue="Try one change with a different approach."
            build={() => techniqueLesson(lesson, ex, done.bpm, trouble)}
          />
        )}
        {easy && timed && (
          <div className="tc-stats">
            <span>
              {stats.onTime} / {ex.steps.length} on time
            </span>
            <span>{done.bpm} bpm</span>
            {stats.release && (
              <span>
                {stats.release.matched} / {stats.release.total} releases
              </span>
            )}
            {stats.deviation !== undefined && (
              <span title="Standard deviation of timing errors. Smaller means more even.">
                {stats.deviation} ms timing variation
              </span>
            )}
            {stats.spread !== undefined && (
              <span title="Time between first and last note of the widest chord attack">
                {stats.spread} ms widest attack
              </span>
            )}
          </div>
        )}
        {control && !failed && !saving && <p className="tx-detail">{control.reason}</p>}
        {work && easy && trouble !== undefined && work.origin[trouble] !== undefined && (
          <p className="tx-detail">
            That’s change {work.origin[trouble] + 1} in the full pattern. Try just this
            variation again.
          </p>
        )}
        {easy && trouble !== undefined && lesson.studio && !work && (
          <p className="tx-detail">{lesson.studio.unit.reset}</p>
        )}
        {easy && pass && (
          <small>
            {returning
              ? 'Check complete. Come back on another day to keep it fresh.'
              : 'First pass saved. Try it again tomorrow to check recall.'}
          </small>
        )}
        {(ease || silent) && !failed && (
          <div className="tc-row tc-center">
            {((!!daily && !work) || tense || rest) && (
              <button className="primary" disabled={saving} onClick={back}>
                {daily && !rest
                  ? 'Continue daily'
                  : rest && daily
                    ? 'Finish session'
                    : 'Back to technique'}{' '}
                <Icon name="arrow" />
              </button>
            )}
            {work && !rest && !tense && (
              <>
                <button
                  className={trouble === undefined ? 'primary' : ''}
                  onClick={() =>
                    reset({
                      mode: 'guided',
                      bpm: Math.min(speed, lesson.exercise.bpm!),
                    })
                  }
                >
                  Play full pattern <Icon name="arrow" size={15} />
                </button>
                <button
                  className={trouble !== undefined ? 'primary' : ''}
                  onClick={() => reset({ work, mode: 'guided', bpm: speed })}
                >
                  Repeat variation
                </button>
                {!preview && (
                  <button disabled={busy} onClick={() => void goTimed()}>
                    With beat · {speed} bpm
                  </button>
                )}
              </>
            )}
            {!work &&
              !daily &&
              easy &&
              trouble === undefined &&
              (preview || pass) &&
              (returnTo ? (
                <a className="action primary" href={saving ? undefined : returnTo.href}>
                  Back to {returnTo.title}
                  <Icon name="arrow" />
                </a>
              ) : next ? (
                <a
                  className="action primary"
                  href={
                    saving
                      ? undefined
                      : fromBar(
                          next,
                          next.studio?.unit === lesson.studio?.unit ? source : undefined
                        )
                  }
                >
                  {preview ? 'Preview next' : 'Next'} · {next.title} <Icon name="arrow" />
                </a>
              ) : (
                <button className="primary" disabled={saving} onClick={back}>
                  {lesson.options ? 'Choose a key' : 'Review your path'}
                </button>
              ))}
            {!work && easy && trouble !== undefined && ex.steps.length > 3 && (
              <button
                disabled={saving}
                className={daily ? '' : 'primary'}
                onClick={() =>
                  reset(
                    lesson.studio
                      ? { mode: 'guided', work: toolsFor(lesson, trouble)[0], bpm: speed }
                      : { mode: 'guided', repair: trouble, bpm: speed }
                  )
                }
              >
                {lesson.studio ? 'Repair the change' : 'Loop three changes'}
              </button>
            )}
            {!work &&
              !preview &&
              !tense &&
              !rest &&
              !pass &&
              (ex.bpm ? (
                <button
                  disabled={saving || busy}
                  className={daily || trouble !== undefined ? '' : 'primary'}
                  onClick={() => void goTimed()}
                >
                  Try the beat · {speed} bpm
                </button>
              ) : (
                <button
                  disabled={saving}
                  className={daily ? '' : 'primary'}
                  onClick={() => reset({ mode: 'independent', bpm: speed })}
                >
                  Try without guides
                </button>
              ))}
            {pass && control?.repeats === 1 && !daily && (
              <button disabled={saving || busy} onClick={() => void goTimed()}>
                Confirm · {speed} bpm
              </button>
            )}
            {!work && !rest && !tense && (
              <button
                disabled={saving}
                onClick={() => reset({ mode: 'guided', bpm: speed })}
              >
                Practise again
              </button>
            )}
          </div>
        )}
        {easy && (
          <details className="tc-listen">
            <summary>Listen back</summary>
            <TakePlayer
              first={{
                notes: sample(ex, done.bpm),
                spanMs: 0,
                corrections: 0,
                assisted: false,
              }}
              firstLabel={{ title: 'Example' }}
              latest={take}
              latestLabel={{ title: 'Your take' }}
            />
            {!work && !preview && !daily && !saving && !failed && (
              <a className="text-link" href={'#/portfolio?take=tech-' + completed.ts}>
                Compare in portfolio <Icon name="arrow" size={15} />
              </a>
            )}
          </details>
        )}
        {tense && !daily && (
          <a className="text-link" href={movementUrl(forLesson(lesson).id)}>
            Movement coach · {forLesson(lesson).title}
            <Icon name="arrow" size={15} />
          </a>
        )}
        {(problem || issue) && <p role="alert">{problem || issue}</p>}
      </section>
      {!returnTo && !work && !daily && easy && !saving && !failed && (
        <Apply lesson={lesson} source={source} />
      )}
    </div>
  );
}

function Player({
  lesson,
  revisit,
  passed,
  round,
  preview,
  daily,
  leave,
  rest,
  reset,
  complete,
}: {
  lesson: Lesson;
  round: Round;
  preview: boolean;
  daily?: boolean;
  leave: () => void;
  rest: () => void;
  reset: (r: Round) => void;
  complete: (done: Completed) => void;
  revisit?: number;
  passed: boolean;
}) {
  const ex = lesson.exercise;
  const [hand] = useState(() => new Rehearsal());
  const [, draw] = useReducer((n) => n + 1, 0);
  const [clock, setClock] = useState<Clock>();
  const [paused, pause] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [halted, halt] = useState(false);
  async function restToday() {
    stop();
    halt(true);
    setStopping(true);
    try {
      if (!preview)
        await store.writeSettings({
          technique: { ...store.settings.technique, restAt: Date.now() },
        });
      rest();
    } catch {
      setStopping(false);
      problem('Couldn’t save the rest reminder. Stay off the keys and try saving again.');
    }
  }
  const [bpm, speed] = useState(round.bpm);
  const [wrong, miss] = useState<number>();
  const [error, problem] = useState('');
  const [ringing, ring] = useState(false);
  const device = useMidiState();
  const events = useRef<NormalizedEvent[]>([]);
  const closed = useRef(false);
  const work = round.work;
  const loop = round.repair !== undefined;
  const first = loop ? Math.max(0, Math.min(round.repair! - 1, ex.steps.length - 3)) : 0;
  const current = useMemo((): Exercise => {
    if (!loop) return ex;
    const steps = ex.steps
      .slice(first, first + 3)
      .map((s) => ({ ...s, at: s.at - ex.steps[first]!.at }));
    return {
      ...ex,
      steps,
      fingers: ex.fingers.slice(first, first + 3),
      beats: Math.ceil(steps.at(-1)!.at + 1),
    };
  }, [loop, ex, first]);
  const board = useMemo(() => keyboardFor(current), [current]);
  const { steps, fingers } = current;
  const extension =
    passed && !daily && !preview && !!ex.bpm && (lesson.options || lesson.chapter >= 6);
  const ceiling = extension ? 120 : (ex.bpm ?? 96);
  const timed = round.mode === 'timed';
  const lead = useMemo(
    () => (timed ? countInWindow(lesson, bpm, store.settings) : 0),
    [timed, lesson, bpm]
  );
  const guided = round.mode === 'guided';
  const demo = !!clock?.demo;
  const tick = useAudioTick(!!clock, 24);
  const beat = clock ? Math.max(-ex.meter, ((tick - clock.start) * bpm) / 60000) : 0;
  const count = timed && (!clock || beat < 0);
  const index = clock
    ? Math.max(
        0,
        steps.findLastIndex((s) => s.at <= beat)
      )
    : Math.min(hand.cursor, steps.length - 1);
  const target = steps[index]!;
  const need = target.keys.filter((k) => !hand.selected.includes(k));
  const show = guided || demo;
  const hint =
    ex.hand === 'Both' && lesson.studio ? undefined : turnCue(ex, index + first);
  const silent = timed && !clock;
  function report() {
    if (closed.current) return;
    closed.current = true;
    stop();
    const ts = performance.now();
    hand.releaseAll(clock?.end ?? ts);
    const take = hand.take();
    const raw = events.current;
    const result =
      timed && clock
        ? timedCheck(lesson, raw, bpm, clock.start, store.settings)
        : freeCheck(lesson, guided, hand.corrections, hand.lastMiss);
    if (timed)
      take.corrections =
        steps.length -
        (result.stats.onTime ?? 0) +
        (result.trouble === undefined ? 0 : result.stats.onTime === steps.length ? 1 : 0);
    complete({
      take,
      result,
      raw,
      start: clock?.start ?? raw[0]?.ts ?? ts,
      ms:
        timed && clock
          ? clock.end - clock.start
          : Math.round(clipLength(take.notes) * 1000),
      ts: Date.now(),
      round: { ...round, bpm },
    });
  }
  const finish = useEffectEvent(report);
  function cancelDemo() {
    session.stopClip();
    hand.resume(performance.now());
    setClock(undefined);
  }
  function listen() {
    if (timed || ringing) return;
    if (demo) {
      cancelDemo();
      return;
    }
    const playback = session.playClip(sample(current, bpm));
    if (!playback) {
      problem('Couldn’t start sound. Try again.');
      return;
    }
    hand.suspend(performance.now());
    miss(undefined);
    setClock({ start: playback.startsAtMs, end: playback.endsAtMs, demo: true });
  }
  const endDemo = useEffectEvent(cancelDemo);
  useEffect(() => {
    if (!clock && !ringing) return;
    const wait = clock ? Math.max(0, clock.end - performance.now()) : 2400;
    const timeout = window.setTimeout(() => (clock?.demo ? endDemo() : finish()), wait);
    return () => window.clearTimeout(timeout);
  }, [clock, ringing]);
  function interrupt() {
    if (paused || closed.current) return;
    if (ringing) {
      report();
      return;
    }
    hand.suspend(performance.now());
    stop();
    setClock(undefined);
    miss(undefined);
    pause(true);
  }
  const freeze = useEffectEvent(interrupt);
  useEffect(() => {
    const previous = audio.mode;
    session.setMode('dry');
    const off = preview ? undefined : midi.onDisconnect(() => freeze());
    function hide() {
      if (document.hidden) freeze();
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.repeat) freeze();
    }
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', key);
    return () => {
      off?.();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', key);
      stop();
      session.setMode(previous);
    };
  }, [preview]);
  useEffect(() => {
    if (!timed || paused) return;
    const frame = requestAnimationFrame(() => {
      const pulse = session.startPulse({
        bpm,
        beats: ex.beats,
        beatsPerBar: ex.meter,
        countInBeats: ex.meter,
      });
      if (!pulse) {
        problem('Couldn’t start the click. Try again.');
        pause(true);
        return;
      }
      setClock({
        start: pulse.gridStartMs,
        end: pulse.gridStartMs + (ex.beats * 60000) / bpm,
        demo: false,
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      session.stopPulse();
    };
  }, [timed, bpm, ex, paused]);
  function input(key: KeyInput) {
    if (paused || silent || closed.current || demo) return;
    if (key.event) events.current.push(key.event);
    if (timed) {
      if (key.ts >= clock!.start - lead && key.ts <= clock!.end) hand.record(key, false);
      return;
    }
    if (hand.cursor === steps.length) {
      if (!key.down) hand.release(key.pitch, key.ts);
      if (!hand.held.size) report();
      return;
    }
    const step = steps[hand.cursor]!;
    if (key.down) miss(step.keys.includes(key.pitch) ? undefined : key.pitch);
    if (hand.play(key, step, preview, guided, true)) {
      miss(undefined);
      if (hand.cursor === steps.length) {
        if (!hand.held.size) {
          report();
          return;
        }
        ring(true);
      }
    }
    draw();
  }
  const mode = loop
    ? 'Repair · ' + (round.lap ?? 0) + ' of 2 clean'
    : timed
      ? 'With beat'
      : demo
        ? 'Listen'
        : 'Your pace';
  const text = ringing
    ? 'Lift your hand to finish.'
    : count
      ? 'Start after the count. Keep going through slips.'
      : timed
        ? 'Stay with the click through any slips.'
        : wrong !== undefined
          ? correction(wrong, need.length ? need : target.keys, ex)
          : demo
            ? 'Watch the highlighted fingers.'
            : work && guided
              ? work.cue
              : preview && target.keys.length > 1
                ? 'Tap each key in the group, or play them together.'
                : hint && show
                  ? hint
                  : !show
                    ? 'Follow the note names without finger or key lights.'
                    : lesson.focus;
  return (
    <section className="study tc tc-player">
      <div className="study-top">
        <button className="quiet" disabled={stopping} onClick={halted ? rest : leave}>
          <Icon name="previous" size={16} />
          {daily ? 'Skip warm-up' : 'Technique'}
        </button>
        <span>{daily ? 'Daily warm-up' : detail(lesson)}</span>
        {paused ? (
          <span />
        ) : (
          <button className="quiet" onClick={interrupt}>
            Pause <Icon name="pause" size={15} />
          </button>
        )}
      </div>
      {paused ? (
        <section className="study-end">
          {halted ? (
            <>
              <h1>Stop here for today</h1>
              <p>Rest your hands. Seek professional advice if pain persists.</p>
              {!stopping && <button onClick={() => void restToday()}>Retry save</button>}
            </>
          ) : (
            <>
              <h1>Rest your hands</h1>
              <p>
                {!preview && !device.connectedInput
                  ? 'Reconnect your MIDI keyboard.'
                  : timed
                    ? 'Your check will start with a fresh count-in.'
                    : 'Take a moment. Your place is saved for this round.'}
              </p>
              <BodyCheck lesson={lesson} />
              <button
                className="primary"
                disabled={!preview && !device.connectedInput}
                onClick={() => {
                  if (timed) {
                    reset(round);
                    return;
                  }
                  hand.resume(performance.now());
                  pause(false);
                }}
              >
                {timed ? 'Restart check' : 'Resume'}
              </button>
              {timed && (
                <button onClick={() => reset({ mode: 'guided', bpm, work })}>
                  Back to your pace
                </button>
              )}
              <button onClick={() => void restToday()}>Pain · Stop for today</button>
            </>
          )}
        </section>
      ) : (
        <>
          <div className="study-head">
            <h1>{lesson.title}</h1>
            <span>
              {mode}
              {!loop && !work && ex.bpm ? ' · ' + rhythm(lesson) : ''} · {index + 1} /{' '}
              {steps.length}
            </span>
          </div>
          {work && (
            <div className="tx-work">
              Rehearsal · Change {work.origin[index]! + 1} in the full pattern
            </div>
          )}
          {!clock && !ringing && guided && (
            <Guide
              id={'technique/' + lesson.id + (work ? '/' + work.name : '')}
              preview={preview}
              auto={!loop && !work && !hand.cursor}
              help={wrong !== undefined}
              problem={wrong !== undefined ? { at: index, played: [wrong] } : undefined}
              cue={hint ?? 'Watch the fingers, then try one change at a time.'}
              before={() => hand.suspend(performance.now())}
              after={() => hand.resume(performance.now())}
              build={() =>
                techniqueLesson(
                  lesson,
                  current,
                  bpm,
                  index || wrong !== undefined ? index : undefined
                )
              }
            />
          )}
          <section className="tc-stage">
            <div className="tc-motion">
              <Hands
                hand={ex.hand}
                guide={show && !ringing ? fingers[index] : undefined}
              />
              <div>
                <small className="tc-label">
                  {count
                    ? 'Count in'
                    : ringing
                      ? 'Last note'
                      : show
                        ? fingerCue(fingers[index]!)
                        : timed
                          ? 'Keep the pulse'
                          : 'Without guides'}
                </small>
                <h2>
                  {count
                    ? clock
                      ? Math.ceil(-beat)
                      : ex.meter
                    : ringing
                      ? 'Release'
                      : names(target.keys, ex)}
                </h2>
                <p role="status">{text}</p>
              </div>
            </div>
            {typeof ex.subdivision === 'object' &&
              (!work || work.cycle) &&
              !loop &&
              show && (
                <PulseGuide
                  rates={ex.subdivision}
                  position={work?.cycle ? target.at : target.at % 1}
                  beat={demo ? (work?.cycle ? beat : beat % 1) : undefined}
                />
              )}
            <div className="tc-strip">
              {steps.slice(index, index + 5).map((step, i) => (
                <div key={step.at} aria-current={!i ? 'step' : undefined}>
                  <small>{!i ? 'Now' : i === 1 ? 'Next' : index + i + 1}</small>
                  <b>{names(step.keys, ex)}</b>
                  {show && (
                    <span>
                      {[fingers[index + i]!.left, fingers[index + i]!.right]
                        .filter(Boolean)
                        .map((g) => g!.split('').join('+'))
                        .join(' · ')}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <progress
              aria-label="Pattern progress"
              value={clock ? Math.max(0, Math.min(steps.length, index + 1)) : hand.cursor}
              max={steps.length}
            />
          </section>
          <div
            className={preview && board.whites > 13 ? 'tc-wide' : undefined}
            style={
              {
                '--whites': board.whites,
                '--row-keys': compactColumns(board.range[0], board.whites),
              } as CSSProperties
            }
          >
            <Instrument
              preview={preview}
              onKey={input}
              range={board.range}
              bindings={board.bindings}
              guide={show && !ringing ? (demo ? target.keys : need) : []}
              selected={hand.selected}
              sharps={!ex.flat}
              caption={preview ? 'On-screen preview' : 'MIDI keyboard'}
            >
              {loop || work
                ? 'Practice only'
                : timed
                  ? bpm + ' bpm'
                  : guided
                    ? '1 = thumb · 5 = little finger'
                    : 'No key lights'}
            </Instrument>
          </div>
          <div className="study-actions">
            {revisit !== undefined && steps.length > 3 && !loop && !timed && (
              <button
                disabled={!!clock || ringing}
                onClick={() =>
                  reset(
                    lesson.studio
                      ? { mode: 'guided', bpm, work: toolsFor(lesson, revisit)[0] }
                      : { mode: 'guided', repair: revisit, bpm }
                  )
                }
              >
                Revisit change {revisit + 1}
              </button>
            )}
            {!timed && (
              <button disabled={ringing} onClick={listen}>
                <Icon name={demo ? 'pause' : 'sound'} size={16} />
                {demo ? 'Stop' : 'Hear it'}
              </button>
            )}
            {work ? (
              <>
                <button
                  disabled={!!clock && demo}
                  onClick={() => reset({ mode: 'guided', bpm })}
                >
                  Full pattern
                </button>
                {!timed && (
                  <button
                    disabled={!!clock || ringing}
                    onClick={() => reset({ mode: 'guided', bpm, work })}
                  >
                    Restart
                  </button>
                )}
                {!preview && !timed && (
                  <button
                    className="primary"
                    disabled={!!clock || ringing}
                    onClick={() => reset({ mode: 'timed', bpm, work })}
                  >
                    Try with beat
                  </button>
                )}
              </>
            ) : loop || timed ? (
              <button onClick={() => reset({ mode: 'guided', bpm })}>
                Back to full pattern
              </button>
            ) : (
              <>
                <button
                  disabled={!!clock || ringing}
                  onClick={() => reset({ mode: guided ? 'independent' : 'guided', bpm })}
                >
                  {guided ? 'Hide guides' : 'Show guides'}
                </button>
                {!lesson.studio &&
                  steps.length >= 7 &&
                  guided &&
                  revisit === undefined && (
                    <button
                      disabled={!!clock || ringing}
                      onClick={() => reset({ mode: 'guided', bpm, repair: index + 1 })}
                    >
                      Loop from here
                    </button>
                  )}
                {ex.bpm && !preview && (
                  <button
                    disabled={!!clock || ringing}
                    className="primary"
                    onClick={() => reset({ mode: 'timed', bpm })}
                  >
                    <Icon name="metronome" size={17} />
                    Play with beat
                  </button>
                )}
                <button
                  disabled={!!clock || ringing}
                  onClick={() => reset({ ...round, bpm })}
                >
                  Restart
                </button>
              </>
            )}
            {!timed && (
              <div className="study-speed">
                <button
                  aria-label="Slower"
                  disabled={demo || bpm <= 24}
                  onClick={() => speed(Math.max(24, bpm - 6))}
                >
                  −
                </button>
                <button
                  title="Reset tempo"
                  disabled={demo}
                  onClick={() => speed(ex.bpm ?? 60)}
                >
                  {bpm} bpm
                </button>
                <button
                  aria-label="Faster"
                  disabled={demo || bpm >= ceiling}
                  onClick={() => speed(Math.min(ceiling, bpm + 6))}
                >
                  +
                </button>
              </div>
            )}
          </div>
          {lesson.studio && !work && !timed && !loop && !ringing && (
            <PracticeTools
              lesson={lesson}
              point={index || revisit || lesson.studio.study.pivot}
              disabled={!!clock}
              start={(w) => reset({ mode: 'guided', bpm, work: w })}
            />
          )}
          <div className="study-rule">
            {work
              ? 'Practice only · Return to the full pattern for a lesson check.'
              : loop
                ? 'Play the three changes twice without a correction.'
                : preview
                  ? 'Play on screen at your pace. Connect MIDI before starting a lesson to save.'
                  : ex.bpm
                    ? 'Check · All changes on time at ' +
                      ex.bpm +
                      ' bpm.' +
                      (ex.touch
                        ? ' Match ' +
                          Math.round(releaseShare(lesson) * 100) +
                          '% of releases.'
                        : '')
                    : 'Check · Play once without guides or corrections.'}
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
