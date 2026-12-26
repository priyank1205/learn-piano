import { graded, slips, type Signal } from '../../teaching/diagnosis.ts';
import {
  isStageSong,
  stagePieceUrl,
  stageProgress,
} from '../../curriculum/stagePiece.ts';
import { asOf, usePracticeTime } from '../../journey/usePracticeTime.ts';
import { Guide } from '../../teaching/Classroom.tsx';
import { scoreLesson } from '../../teaching/score.ts';
import { correction } from '../../teaching/lesson.ts';
import { useEffect, useEffectEvent, useMemo, useReducer, useRef, useState } from 'react';
import { audio, session, useAudioTick } from '../../audio/index.ts';
import { midi, type NormalizedEvent } from '../../midi.ts';
import { store } from '../../store/index.ts';
import {
  captureTimed,
  freeTrace,
  performanceOf,
  type Performance,
  type Trace,
} from '../../portfolio/capture.ts';
import { trainingUrl } from '../../performance/plan.ts';
import { pedalTrace } from '../../performance/sound.ts';
import { gradeSequence } from '../../grade/sequence.ts';
import { Rehearsal } from '../../daily/music.ts';
import { noteNameOf } from '../../theory.ts';
import Instrument, { type KeyInput } from '../../first/Instrument.tsx';
import Icon from '../../Icon.tsx';
import { piece } from '../catalog.ts';
import BarRoom from '../skills/BarRoom.tsx';
import { guidance } from './guidance.ts';
import { courses, type CourseId } from './plan.ts';
import {
  barLabel,
  hands,
  keyboard,
  label,
  passage,
  performanceClip,
  timedScore,
  type Task,
} from './music.ts';

interface Props {
  id: CourseId;
  task: Task;
  path: Task[];
  preview: boolean;
  explore?: number;
  warmBar?: number;
  compact: boolean;
  bpm: number;
  tempo: (bpm: number) => void;
  completed: Set<string>;
  saving: boolean;
  writeError: string;
  save: (ms: number, recording?: Performance, passed?: boolean) => void;
  go: (task: Task, warmBar?: number) => void;
  back: () => void;
}
type Clock = { mode: 'demo' | 'timed'; start: number; end: number };
const names = (keys: number[]) =>
  keys.map((p) => noteNameOf(p).replace('#', '♯')).join(' + ');
const silence = () => {
  session.stopClip();
  session.stopPulse();
};
function timeLabel(beat: number) {
  if (beat < 0) return 'Pickup';
  const fraction = beat % 1;
  const tag =
    Math.abs(fraction - 1 / 3) < 0.01
      ? '⅓'
      : Math.abs(fraction - 2 / 3) < 0.01
        ? '⅔'
        : fraction === 0.5
          ? '&'
          : fraction === 0.25
            ? 'e'
            : fraction === 0.75
              ? 'a'
              : fraction
                ? '·'
                : '';
  return String(Math.floor(beat) + 1) + tag;
}

export default function Practice({
  id,
  task,
  path,
  preview,
  explore,
  warmBar,
  compact,
  bpm,
  tempo,
  completed,
  save,
  saving,
  writeError,
  go,
  back,
}: Props) {
  const course = courses[id];
  const [exploring, openBar] = useState(explore);
  const [single, setSingle] = useState(warmBar);
  const [repeating, setLoop] = useState<number>();
  const loop = single ?? repeating;
  const [laps, setLaps] = useState(0);
  const music = useMemo(
    () => passage(id, loop ? { from: loop, to: loop } : task, task.part, compact),
    [id, task, compact, loop]
  );
  const { steps } = music;
  const board = useMemo(() => keyboard(music), [music]);
  const [hand, rehearse] = useState(() => new Rehearsal());
  const [, redraw] = useReducer((x) => x + 1, 0);
  const [guides, show] = useState(true);
  const [clock, setClock] = useState<Clock>();
  const [wrong, miss] = useState<number>();
  const [paused, pause] = useState(false);
  const [result, finish] = useState<{
    problem?: Signal;
    passed: boolean;
    summary: string;
    bar?: number;
    recording?: Performance;
  }>();
  const [ringing, ring] = useState(false);
  function capture(take: ReturnType<Rehearsal['take']>, trace: Trace) {
    return {
      ...performanceOf(
        { song: id, full: true, compact, part: task.part, from: task.from, to: task.to },
        take,
        trace,
        bpm,
        'midi',
        Date.now()
      ),
      pedal: pedalTrace(events.current, clock?.start, clock?.end),
    };
  }
  const [error, setError] = useState('');
  const events = useRef<NormalizedEvent[]>([]);
  const elapsed = useRef({ last: 0, ms: 0 });
  const tick = useAudioTick(!!clock, 25);
  const index = path.indexOf(task);
  const next = path[index + 1];
  const group = path.filter((t) => t.from === task.from && t.kind === 'learn');
  const timed = clock?.mode === 'timed';
  const demo = clock?.mode === 'demo';
  const at = clock ? ((tick - clock.start) * bpm) / 60000 : 0;
  const count =
    timed && at < 0 ? Math.min(music.meter - music.pickup, Math.ceil(-at)) : 0;
  const cursor = clock
    ? Math.max(
        0,
        steps.findLastIndex((s) => s.at <= at)
      )
    : Math.min(hand.cursor, steps.length - 1);
  const target = steps[cursor]!;
  const visibleKeys = board.windows.get(target.bar) ?? board.range;
  const resting = !!clock && !count && at < target.at;
  const expected = target.keys.filter((p) => !hand.selected.includes(p));
  const activeSection = course.chapters.findLast((c) => c.start <= target.bar)!;
  function stop() {
    silence();
    setClock(undefined);
  }
  function reset() {
    stop();
    rehearse(new Rehearsal());
    miss(undefined);
    finish(undefined);
    setError('');
    elapsed.current = { last: 0, ms: 0 };
    setLaps(0);
    events.current = [];
  }
  function listen() {
    if (clock) {
      stop();
      hand.resume(performance.now());
      return;
    }
    const playback = session.playClip(performanceClip(music, bpm));
    if (playback) {
      hand.suspend(performance.now());
      setClock({ mode: 'demo', start: playback.startsAtMs, end: playback.endsAtMs });
    } else setError('Sound couldn’t start. Try again.');
  }
  function startTimed() {
    reset();
    const plan = session.startPulse({
      bpm,
      beats: music.beats,
      countInBeats: music.meter - music.pickup,
      beatsPerBar: music.meter,
      pickupBeats: music.pickup,
    });
    if (!plan) {
      setError('The click couldn’t start. You can still play at your pace.');
      return;
    }
    setClock({
      mode: 'timed',
      start: plan.gridStartMs,
      end: plan.gridStartMs + (music.beats * 60000) / bpm,
    });
  }
  const endClock = useEffectEvent(() => {
    stop();
    if (clock?.mode !== 'timed') {
      hand.resume(performance.now());
      return;
    }
    const spec = timedScore(id, music, bpm, clock.start, store.settings.splitPoint);
    const result = gradeSequence(events.current, spec);
    const aligned = result.perEvent.filter((e) => e.status === 'on-time').length;
    const trouble = result.perEvent.find((e) => e.index >= 0 && e.status !== 'on-time');
    const passed = result.correct && aligned === steps.length;
    const played = captureTimed(
      steps,
      events.current,
      result.perEvent,
      clock.start,
      clock.end,
      bpm,
      spec.grading.tolerances?.chordClusterMs
    );
    if (played) played.take.assisted = guides;
    const recording = played ? capture(played.take, played.trace) : undefined;
    if (passed || recording) save(clock.end - clock.start, recording, passed);
    finish({
      passed,
      problem: graded(trouble ?? result.perEvent.find((e) => e.status === 'extra')),
      summary: aligned + ' of ' + steps.length + ' changes on time at ' + bpm + ' bpm.',
      recording,
      bar: trouble ? steps[trouble.index]?.bar : recording?.trace.faults[0]?.bar,
    });
  });
  useEffect(() => {
    if (!clock) return;
    const handle = window.setTimeout(
      () => endClock(),
      Math.max(0, clock.end - performance.now())
    );
    return () => window.clearTimeout(handle);
  }, [clock]);
  function interrupt() {
    if (exploring || ringing) return;
    hand.suspend(performance.now());
    stop();
    session.panic();
    elapsed.current.last = 0;
    if (!result) pause(true);
  }
  const suspend = useEffectEvent(interrupt);
  useEffect(() => {
    const previous = audio.mode;
    session.setMode('dry');
    const off = preview ? () => {} : midi.onDisconnect(() => suspend());
    const hide = () => {
      if (document.hidden) suspend();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') suspend();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', esc);
    return () => {
      off();
      silence();
      session.panic();
      session.setMode(previous);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', esc);
    };
  }, [preview]);
  function completePart() {
    ring(false);
    const take = hand.take();
    const recording = preview ? undefined : capture(take, freeTrace(hand, steps, take));
    save(elapsed.current.ms, recording);
    finish({
      passed: true,
      problem: slips(steps, take.notes, hand.targets),
      recording,
      bar: recording?.trace.faults[0]?.bar,
      summary: hand.corrections
        ? 'All notes found with ' +
          hand.corrections +
          (hand.corrections === 1 ? ' correction.' : ' corrections.')
        : 'Every note in order. Try it again with the guides hidden.',
    });
  }
  const releaseLast = useEffectEvent(() => {
    hand.releaseAll(performance.now());
    completePart();
  });
  useEffect(() => {
    if (!ringing) return;
    const timer = window.setTimeout(() => releaseLast(), 2500);
    return () => window.clearTimeout(timer);
  }, [ringing]);
  const pedal = useEffectEvent((event: NormalizedEvent) => {
    if (!result && !paused && !demo && event.type === 'cc' && event.cc?.num === 64)
      events.current.push(event);
  });
  useEffect(() => (preview ? undefined : midi.subscribe((e) => pedal(e))), [preview]);
  function play(input: KeyInput) {
    if (ringing) {
      if (!input.down) hand.release(input.pitch, input.ts);
      if (!hand.held.size) {
        completePart();
      }
      return;
    }
    if (result || paused || demo) {
      if (!input.down) hand.release(input.pitch, input.ts);
      return;
    }
    if (input.event && (!clock || input.ts <= clock.end))
      events.current.push(input.event);
    if (timed) return;
    const cue = steps[hand.cursor];
    if (!cue) return;
    const time = elapsed.current;
    if (time.last) time.ms += Math.min(10000, Math.max(0, input.ts - time.last));
    time.last = input.ts;
    if (input.down) miss(cue.keys.includes(input.pitch) ? undefined : input.pitch);
    if (hand.play(input, cue, preview, guides, true, cue.held)) {
      miss(undefined);
      if (hand.cursor === steps.length) {
        if (single) {
          // A bar picked midway through a lesson gets one ungraded run.
          // Rejoin the whole lesson before allowing a checkpoint.
          reset();
          setSingle(undefined);
          return;
        }
        if (loop) {
          rehearse(new Rehearsal());
          setLaps((n) => n + 1);
          return;
        }
        if (!preview && hand.held.size) ring(true);
        else completePart();
      }
    }
    redraw();
  }
  const notice = preview
    ? 'Preview · Unsaved'
    : saving
      ? 'Saving…'
      : writeError || 'Saved on this device';
  const now = usePracticeTime();
  const stage =
    task.kind === 'run' && result && !preview && !saving && !writeError && isStageSong(id)
      ? stageProgress(id, store.sessions, asOf(now, store.sessions))
      : undefined;
  const retryTask = result?.bar
    ? path.find((t) => t.kind === 'learn' && t.from <= result.bar! && t.to >= result.bar!)
    : undefined;
  const tip = count
    ? 'Start after the count.'
    : resting
      ? 'Wait for the first note.'
      : demo
        ? 'Listen for the spacing between notes.'
        : timed
          ? 'Keep playing through any slips.'
          : wrong !== undefined
            ? correction(wrong, expected.length ? expected : target.keys)
            : hand.selected.length
              ? expected.length
                ? 'Add ' + names(expected) + '.'
                : 'Play these notes together.'
              : target.keys.length > 1
                ? preview
                  ? 'Tap the highlighted keys, together or one at a time.'
                  : 'Play the highlighted notes together.'
                : guidance(id, target, activeSection.cue);
  function exploreBar() {
    elapsed.current.last = 0;
    hand.suspend(performance.now());
    session.panic();
    openBar(result?.bar ?? target.bar);
  }
  if (exploring)
    return (
      <BarRoom
        place={{
          song: id,
          bar: exploring,
          side: task.part === 'together' ? undefined : task.part,
          full: true,
          compact,
        }}
        range={explore ? [1, course.bars] : loop ? [loop, loop] : [task.from, task.to]}
        bpm={bpm}
        preview={preview}
        leave={({ bar, side }) => {
          // Mid-lesson explorations return to the exact original cursor.
          if (!explore) {
            hand.resume(performance.now());
            return openBar(undefined);
          }
          const selected =
            path.find(
              (t) => t.kind === 'learn' && t.from <= bar && t.to >= bar && t.part === side
            ) ?? task;
          go(selected, bar === selected.from ? undefined : bar);
        }}
      />
    );
  return (
    <div className="song-studio course-studio">
      <div className="song-top">
        <button className="song-back" onClick={back} disabled={saving}>
          <Icon name="previous" />
          Path
        </button>
        <span>{piece(id).title}</span>
        <button
          className="song-back"
          onClick={
            paused
              ? () => {
                  hand.resume(performance.now());
                  pause(false);
                }
              : interrupt
          }
          disabled={!!result || ringing}
        >
          <Icon name={paused ? 'play' : 'pause'} />
          {paused ? 'Resume' : 'Pause'}
        </button>
      </div>
      {paused ? (
        <div className="song-center">
          <div className="song-cover" />
          <h1>Take a breath</h1>
          <p>
            {barLabel(task)} · {label(task)}
          </p>
          <button
            className="action primary"
            onClick={() => {
              hand.resume(performance.now());
              pause(false);
            }}
          >
            Resume
          </button>
          <button onClick={back}>Back to path</button>
        </div>
      ) : result ? (
        <div className="song-center">
          <div className="song-cover" />
          <div className="eyebrow">
            {barLabel(task)} · {label(task)}
          </div>
          <h1>
            {!result.passed
              ? 'Keep practising'
              : task.kind === 'run'
                ? 'You played it through'
                : task.kind === 'join'
                  ? 'Section joined'
                  : 'Part complete'}
          </h1>
          <p>{result.summary}</p>
          {result.problem && (
            <Guide
              id={'score/' + id + '/' + task.key}
              auto={false}
              preview={preview}
              problem={result.problem}
              cue="Work on the change that caught you."
              build={() => scoreLesson(id, music, bpm, result.problem?.at)}
            />
          )}
          {stage &&
            (stage.passed ? (
              <p>Stage check passed</p>
            ) : (
              <a className="text-link" href={stagePieceUrl(stage.plan.id) + '&check'}>
                Stage check · {stage.count} of {stage.plan.takes} takes ·{' '}
                {stage.plan.target} bpm <Icon name="arrow" size={15} />
              </a>
            ))}
          {(result.passed || result.recording) && <small role="status">{notice}</small>}
          {result.recording && !saving && !writeError && (
            <a className="text-link" href={'#/portfolio?take=' + result.recording.id}>
              <Icon name="waveform" size={17} />
              Hear your take & feedback <Icon name="arrow" size={15} />
            </a>
          )}
          {result.recording && !saving && !writeError && (
            <a
              className="text-link"
              href={trainingUrl(
                result.recording.selection,
                result.recording.trace.faults.length ? 'repair' : 'memory',
                result.recording.id
              )}
            >
              {result.recording.trace.faults.length
                ? 'Loop the tricky change'
                : 'Try from memory'}{' '}
              <Icon name="arrow" size={15} />
            </a>
          )}
          {writeError && (
            <button
              disabled={saving}
              onClick={() => save(0, result.recording, result.passed)}
            >
              Retry save
            </button>
          )}
          {result.passed && next ? (
            <button className="action primary" disabled={saving} onClick={() => go(next)}>
              Next · {label(next)} · {barLabel(next)} <Icon name="arrow" />
            </button>
          ) : retryTask ? (
            <button
              className="action primary"
              disabled={saving}
              onClick={() => go(retryTask)}
            >
              Work on bar {result.bar} <Icon name="arrow" />
            </button>
          ) : (
            <button
              className="action primary"
              disabled={saving || ringing}
              onClick={back}
            >
              Back to path
            </button>
          )}
          <button disabled={saving} onClick={exploreBar}>
            <Icon name="sparkle" />
            Explore bar {result.bar ?? target.bar}
          </button>
          <button disabled={saving} className="song-back" onClick={reset}>
            <Icon name="repeat" />
            Play again
          </button>
        </div>
      ) : (
        <div className="song-work" data-wide="true">
          <div className="song-heading">
            <div>
              <div className="eyebrow">
                {task.kind === 'run'
                  ? 'Full performance'
                  : 'Section ' +
                    (course.chapters.indexOf(task.chapter) + 1) +
                    ' of ' +
                    course.chapters.length}{' '}
                · {barLabel(task)}
              </div>
              <h1>{task.kind === 'run' ? activeSection.title : task.chapter.title}</h1>
            </div>
            {task.kind === 'learn' ? (
              <div className="song-parts">
                {group.map((t) => (
                  <button
                    key={t.key}
                    aria-pressed={t === task}
                    disabled={ringing}
                    onClick={() => go(t)}
                  >
                    {completed.has(t.key) && <Icon name="check" size={12} />}
                    {hands[t.part]}
                  </button>
                ))}
              </div>
            ) : (
              <span>{label(task)}</span>
            )}
          </div>
          {!clock && !ringing && guides && task.kind !== 'run' && (
            <Guide
              id={'score/' + id + '/' + task.key}
              preview={preview}
              auto={!cursor && !loop}
              help={wrong !== undefined}
              problem={wrong !== undefined ? { at: cursor, played: [wrong] } : undefined}
              cue={'Take bar ' + target.bar + ' one change at a time.'}
              before={() => hand.suspend(performance.now())}
              after={() => hand.resume(performance.now())}
              build={() =>
                scoreLesson(
                  id,
                  music,
                  bpm,
                  cursor || wrong !== undefined ? cursor : undefined
                )
              }
            />
          )}
          <section className="course-cue">
            <span className="eyebrow">
              Bar {target.bar} ·{' '}
              {target.beat < 0 ? 'Pickup' : 'Beat ' + timeLabel(target.beat)} ·{' '}
              {cursor + 1} / {steps.length}{' '}
              {single ? ' · Play once' : loop && ' · Loop ' + (laps + 1)}
            </span>
            <h2>
              {count ? 'Get ready · ' + count : resting ? 'Rest' : names(target.keys)}
            </h2>
            <p>{tip}</p>
            <div className="score-window">
              {steps.slice(cursor, cursor + 6).map((s, i) => (
                <div key={s.at} data-current={i === 0}>
                  <small>
                    {i === 0
                      ? 'Now'
                      : s.bar !== steps[cursor + i - 1]?.bar
                        ? 'Bar ' + s.bar
                        : timeLabel(s.beat)}
                  </small>
                  {(['right', 'left'] as const).map((side) => (
                    <span data-hand={side} key={side}>
                      {s[side].length ? (
                        <>
                          <b>{side === 'right' ? 'R' : 'L'}</b>
                          {names(s[side])}
                        </>
                      ) : (
                        '·'
                      )}
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <span className="song-line">
              <i style={{ width: (100 * cursor) / steps.length + '%' }} />
            </span>
          </section>
          <div
            className="lesson-board"
            style={
              {
                '--whites': Array.from(
                  { length: visibleKeys[1] - visibleKeys[0] + 1 },
                  (_, i) => visibleKeys[0] + i
                ).filter((k) => !noteNameOf(k).includes('#')).length,
              } as React.CSSProperties
            }
          >
            <Instrument
              preview={preview}
              onKey={play}
              range={visibleKeys}
              bindings={board.bindings}
              selected={hand.selected}
              guide={resting ? [] : demo ? target.keys : guides ? expected : []}
              caption={preview ? 'Preview · Unsaved' : 'MIDI keyboard'}
            >
              {single
                ? 'Then play ' + barLabel(task).toLowerCase()
                : loop
                  ? 'Loop · No progress saved'
                  : music.adapted
                    ? '61-key adaptation'
                    : target.held.length
                      ? 'Hold ' + names(target.held)
                      : preview
                        ? 'Tap or type the shortcuts'
                        : 'Follow the score'}
            </Instrument>
          </div>
          {ringing ? (
            <p role="status">Let the last note ring, then lift your hands.</p>
          ) : (
            <div className="song-tools">
              <button className="explore-bar" disabled={!!clock} onClick={exploreBar}>
                <Icon name="sparkle" />
                Explore bar {target.bar}
              </button>
              <button onClick={listen}>
                <Icon name={clock ? 'pause' : 'sound'} />
                {clock ? 'Stop' : 'Hear part'}
              </button>
              <button
                disabled={clock?.mode === 'timed'}
                onClick={() => show(!guides)}
                aria-pressed={guides}
              >
                <Icon name="piano" />
                {guides ? 'Hide keys' : 'Show keys'}
              </button>
              <button
                disabled={!!clock}
                aria-pressed={!!loop}
                onClick={() => {
                  reset();
                  setSingle(undefined);
                  setLoop(loop ? undefined : target.bar);
                }}
              >
                <Icon name="repeat" />
                {loop ? 'Back to part' : 'Loop bar'}
              </button>
              {!preview && !clock && !loop && (
                <button onClick={startTimed}>
                  <Icon name="metronome" />
                  With beat
                </button>
              )}
              <div className="song-tempo">
                <button
                  aria-label="Slower"
                  disabled={!!clock || bpm <= 24}
                  onClick={() => tempo(Math.max(24, bpm - 6))}
                >
                  −
                </button>
                <span>{bpm} bpm</span>
                <button
                  aria-label="Faster"
                  disabled={!!clock || bpm >= course.tempo}
                  onClick={() => tempo(Math.min(course.tempo, bpm + 6))}
                >
                  +
                </button>
              </div>
              <button onClick={reset}>Restart</button>
              {next && (
                <button onClick={() => go(next)}>
                  Skip <Icon name="next" />
                </button>
              )}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
