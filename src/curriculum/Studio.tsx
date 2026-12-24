import { tuneUrl } from '../book/tunes.ts';
import { Guide } from '../teaching/Classroom.tsx';
import { coaching, pathLesson } from '../teaching/path.ts';
import { correction } from '../teaching/lesson.ts';
import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useReducer,
  type RefObject,
} from 'react';
import { audio, session, useAudioTick } from '../audio/index.ts';
import Instrument, { type KeyInput } from '../first/Instrument.tsx';
import { midi, useMidiState, type NormalizedEvent } from '../midi.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import { Rehearsal, type Take } from '../daily/music.ts';
import { store, useProgressStore } from '../store/index.ts';
import { useAudition } from '../song/useAudition.ts';
import Icon from '../Icon.tsx';
import LeanNote from '../keyboard/LeanNote.tsx';
import { stageOf, studyKey, studyUrl, stageUrl, subjects } from './syllabus.ts';
import { journey, type Target, type StudyAttempt } from './progress.ts';
import { names, repair, demonstration, beatLabel } from './patterns.ts';
import {
  allowance,
  checkStudy,
  checkNotes,
  keyboardFor,
  specification,
  type Feedback,
} from './check.ts';
import Staff from './Staff.tsx';
import '../first/first.css';
import './studio.css';

interface Props extends Target {
  visitRef?: RefObject<string | undefined>;
  daily?: {
    preview: boolean;
    leave: (elapsed: number) => void;
    /** The next study of this lesson, while the warm-up has room for it. */
    more?: Target & { start: (elapsed: number) => void };
  };
}
type Clock = { kind: 'listen' | 'test'; start: number; end: number };
type Saved = { attempt: StudyAttempt; events: NormalizedEvent[]; origin: number };

function stop() {
  session.stopPulse();
  session.stopClip();
}
export default function Studio({ lesson, index, visitRef, daily }: Props) {
  const stage = stageOf(lesson);
  const study = lesson.studies[index]!;
  const key = studyKey(lesson, index);
  const s = useProgressStore();
  const [now] = useState(Date.now);
  const [atStart] = useState(() => journey(s.settings, s.sessions, now));
  const previous = atStart.latest.get(key);
  const review = atStart.completed.has(key);
  const device = useMidiState();
  const [preview, setPreview] = useState(daily?.preview ?? !device.connectedInput);
  const [paused, pause] = useState(false);
  const [guided, guide] = useState(
    !review && lesson.kind !== 'ear' && lesson.kind !== 'read'
  );
  const [bpm, tempo] = useState(previous?.bpm ?? study.bpm ?? 68);
  const [increase, offerIncrease] = useState(false);
  const [loop, setLoop] = useState<number>();
  const [laps, lap] = useState(0);
  const [heard, hear] = useState(false);
  const current = useMemo(
    () => (loop === undefined ? study : repair(study, loop)),
    [study, loop]
  );
  const board = useMemo(() => keyboardFor(study), [study]);
  const [hand, setHand] = useState(() => new Rehearsal());
  const [, paint] = useReducer((n) => n + 1, 0);
  const [wrong, miss] = useState<number>();
  const [result, finish] = useState<Feedback>();
  const [take, setTake] = useState<Take>();
  const [comparing, compare] = useState(false);
  const [silent, setSilent] = useState(false);
  const [saving, save] = useState(false);
  const [problem, setProblem] = useState('');
  const [failed, retry] = useState<Saved>();
  const [clock, setClock] = useState<Clock>();
  const events = useRef<NormalizedEvent[]>([]);
  const elapsed = useRef({ last: 0, ms: 0, total: 0 });
  // Exclude pauses and demonstrations from playback without changing
  // the MIDI clock or the raw events used for timing checks.
  const breakTime = useRef({ since: 0, offset: 0 });
  function suspendTake() {
    const time = breakTime.current;
    if (time.since) return;
    time.since = performance.now();
    hand.releaseAll(time.since - time.offset);
    elapsed.current.last = 0;
  }
  function continueTake() {
    const time = breakTime.current;
    if (time.since) time.offset += performance.now() - time.since;
    time.since = 0;
  }
  const guard = useRef(false);
  const { prepare, busy, issue, stop: cancel } = useAudition();
  const tick = useAudioTick(!!clock, 25);
  const beat = clock ? ((tick - clock.start) * bpm) / 60000 : 0;
  const listening = clock?.kind === 'listen';
  const test = clock?.kind === 'test';
  const count = test && beat < 0 ? Math.min(study.meter, Math.ceil(-beat)) : 0;
  const cursor = clock
    ? Math.max(
        0,
        current.steps.findLastIndex((step) => step.at <= beat)
      )
    : Math.min(hand.cursor, current.steps.length - 1);
  const target = current.steps[cursor]!;
  const ear = lesson.kind === 'ear';
  const read = lesson.kind === 'read';
  const blind = ear && !guided;
  const waiting = blind && !heard && !listening;
  const showKeys = !test && !blind && (guided || listening);
  const pace = study.bpm;
  const mode =
    loop !== undefined
      ? 'Repair loop'
      : test
        ? 'Timing check'
        : guided
          ? 'Guided practice'
          : 'Independent';
  const spare = allowance(study.steps.length).slips;
  const more =
    daily?.more &&
    !review &&
    !atStart.completed.has(studyKey(daily.more.lesson, daily.more.index))
      ? daily.more
      : undefined;
  const next = stage.lessons[stage.lessons.indexOf(lesson) + 1];
  const here = atStart.stages.find((p) => p.stage === stage)!;
  const tune = here.optional
    ? undefined
    : here.tunes.find((t) => !t.passed && t.tune.lesson === lesson.id)?.tune;
  const nextUrl =
    review && !preview
      ? '#/path'
      : index + 1 < lesson.studies.length
        ? studyUrl(lesson, index + 1)
        : tune
          ? tuneUrl(tune)
          : next
            ? studyUrl(next, 0)
            : stageUrl(stage);
  const nextTitle =
    review && !preview
      ? 'Your learning path'
      : index + 1 < lesson.studies.length
        ? lesson.studies[index + 1]!.title
        : (tune?.title ?? next?.title ?? 'Stage project');
  const pending = target.keys.filter((k) => !hand.selected.includes(k));
  const targetNames = names(target.keys, study);

  function reset(hints = guided, spot?: number) {
    stop();
    cancel();
    setClock(undefined);
    offerIncrease(false);
    setLoop(spot);
    lap(0);
    setHand(new Rehearsal());
    guide(hints);
    miss(undefined);
    finish(undefined);
    setTake(undefined);
    compare(false);
    retry(undefined);
    setProblem('');
    events.current = [];
    guard.current = false;
    breakTime.current = { since: 0, offset: 0 };
    elapsed.current.last = elapsed.current.ms = 0;
    if (ear) hear(false);
  }
  async function persist(data: Saved) {
    save(true);
    retry(undefined);
    try {
      const id = await store.saveStudy(
        data.attempt,
        data.events,
        data.origin,
        visitRef?.current,
        !!daily
      );
      if (visitRef) visitRef.current = id;
    } catch {
      retry(data);
    } finally {
      save(false);
    }
  }
  function report(feedback: Feedback, ms: number, timed?: Clock) {
    if (guard.current) return;
    guard.current = true;
    finish(feedback);
    setTake(hand.take());
    offerIncrease(!!timed && feedback.result === 'practice');
    elapsed.current.total += ms;
    const silence = !events.current.some((e) => e.type === 'on');
    setSilent(silence);
    if (preview || silence) return;
    void persist({
      attempt: {
        key,
        ts: Date.now(),
        ms,
        mode: timed ? 'timed' : guided ? 'guided' : 'independent',
        bpm: pace ? bpm : undefined,
        result: feedback.result,
        trouble: feedback.trouble,
      },
      events: [...events.current],
      origin: timed?.start ?? events.current[0]!.ts,
    });
  }
  function end() {
    stop();
    setClock(undefined);
    if (!clock) return;
    if (listening) {
      continueTake();
      hear(true);
      return;
    }
    const spec = specification(lesson, index, bpm, clock.start, s.settings);
    report(checkStudy(spec, events.current, study), clock.end - clock.start, clock);
  }
  const onEnd = useEffectEvent(end);
  useEffect(() => {
    if (!clock) return;
    const handle = window.setTimeout(
      () => onEnd(),
      Math.max(0, clock.end - performance.now())
    );
    return () => window.clearTimeout(handle);
  }, [clock]);
  async function listen() {
    if (test) {
      reset(false);
      return;
    }
    if (clock) {
      continueTake();
      stop();
      setClock(undefined);
      return;
    }
    if (!(await prepare(true))) return;
    const clip = session.playClip(demonstration(current, bpm, lesson.kind === 'legato'));
    if (!clip) {
      setProblem('Couldn’t play the example. Try again.');
      return;
    }
    suspendTake();
    setClock({ kind: 'listen', start: clip.startsAtMs, end: clip.endsAtMs });
  }
  async function timeCheck(speed = bpm) {
    if (!(await prepare(false))) return;
    reset(false);
    tempo(speed);
    const pulse = session.startPulse({
      bpm: speed,
      countInBeats: study.meter,
      beats: study.beats,
      beatsPerBar: study.meter,
    });
    if (!pulse) {
      setProblem('Couldn’t start the pulse. Try again.');
      return;
    }
    setClock({
      kind: 'test',
      start: pulse.gridStartMs,
      end: pulse.gridStartMs + (study.beats * 60000) / speed,
    });
  }
  async function connect() {
    if (!(await prepare(false))) return;
    if (preview) reset();
    else continueTake();
    setPreview(false);
    pause(false);
  }
  function interrupt() {
    cancel();
    stop();
    session.panic();
    setClock(undefined);
    if (!result) {
      // A timed check needs a fresh count-in. In free practice, keep the
      // position and discard only the unfinished chord and paused time.
      if (test) reset(false);
      else {
        suspendTake();
        miss(undefined);
      }
      pause(true);
    }
  }
  const suspend = useEffectEvent(interrupt);
  useEffect(() => {
    const before = audio.mode;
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
      stop();
      session.panic();
      session.setMode(before);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', esc);
    };
  }, [preview]);

  function play(input: KeyInput) {
    if (guard.current || paused || waiting || listening || busy) {
      if (!input.down) hand.release(input.pitch, input.ts - breakTime.current.offset);
      return;
    }
    if (test) {
      if (input.event && input.ts <= clock.end) {
        events.current.push(input.event);
        if (input.ts >= clock.start - 120) hand.record(input, false);
      }
      return;
    }
    const step = current.steps[hand.cursor];
    if (!step) return;
    if (input.event) events.current.push(input.event);
    const t = elapsed.current;
    if (t.last) t.ms += Math.min(10000, Math.max(0, input.ts - t.last));
    t.last = input.ts;
    if (input.down) miss(step.keys.includes(input.pitch) ? undefined : input.pitch);
    if (
      hand.play(
        { ...input, ts: input.ts - breakTime.current.offset },
        step,
        preview,
        guided,
        true
      )
    ) {
      miss(undefined);
      if (hand.cursor === current.steps.length) {
        if (loop !== undefined) {
          lap((n) => n + 1);
          setHand(new Rehearsal());
          events.current = [];
        } else {
          report(checkNotes(study, guided, hand.corrections, hand.lastMiss), t.ms);
        }
      }
    }
    paint();
  }
  const progress = cursor + 1;
  const total = current.steps.length;
  const nextSpeed = increase && pace ? Math.min(pace, bpm + 6) : bpm;
  const nextCheck = () => (pace && !preview ? void timeCheck(nextSpeed) : reset(false));
  const title = waiting
    ? 'Listen first'
    : count
      ? 'Ready in ' + count
      : blind
        ? listening
          ? 'Listen…'
          : 'Play it back'
        : read && !guided
          ? 'Read the notes'
          : targetNames;
  const tip = waiting
    ? 'Hear the phrase, then play it back. Start on ' +
      names([study.steps[0]!.keys[0]!], study) +
      '.'
    : listening
      ? 'Listen for the shape of the phrase.'
      : test
        ? count
          ? 'Start after the count.'
          : 'Keep going through any slips.'
        : wrong !== undefined
          ? guided
            ? correction(wrong, pending.length ? pending : target.keys, study)
            : 'You played ' +
              names([wrong], study) +
              '. Try again, or turn on key guides.'
          : hand.selected.length
            ? pending.length
              ? guided
                ? 'Add ' + names(pending, study) + '.'
                : 'Complete the chord.'
              : 'Strike the notes together.'
            : preview && guided && target.keys.length > 1
              ? 'Tap each highlighted note to build the chord.'
              : lesson.cue;
  const exit = daily ? (
    result ? (
      <span />
    ) : (
      <button
        className="quiet"
        disabled={saving}
        onClick={() => daily.leave(elapsed.current.total)}
      >
        Skip warm-up <Icon name="arrow" size={16} />
      </button>
    )
  ) : (
    <a className="text-link" href={stageUrl(stage)}>
      <Icon name="previous" size={16} />
      Back to stage
    </a>
  );
  const progressError = failed ? (
    <p role="alert">
      Couldn’t save this take.{' '}
      <button onClick={() => void persist(failed)}>Retry save</button>
    </p>
  ) : null;
  return (
    <div className="study">
      <div className="study-top">
        {exit}
        <span>{daily ? 'Daily warm-up' : stage.title}</span>
        {result || paused ? (
          <span />
        ) : (
          <button className="quiet" onClick={interrupt}>
            Pause <Icon name="pause" size={15} />
          </button>
        )}
      </div>
      {paused ? (
        <section className="study-end">
          <Icon name="moon" size={30} />
          <h1>
            {!preview && !device.connectedInput
              ? 'Keyboard disconnected'
              : 'A moment to breathe'}
          </h1>
          <p>
            {lesson.title} · {study.title}
          </p>
          {!preview && !device.connectedInput ? (
            <button className="primary" disabled={busy} onClick={() => void connect()}>
              Reconnect
            </button>
          ) : (
            <button
              className="primary"
              onClick={() => {
                continueTake();
                pause(false);
              }}
            >
              Resume study
            </button>
          )}
        </section>
      ) : result ? (
        <section className="study-end">
          <span className="date-line">
            {preview
              ? 'Preview · Unsaved'
              : saving
                ? 'Saving…'
                : failed
                  ? 'Save interrupted'
                  : silent
                    ? 'No notes received'
                    : 'Saved on this device'}
          </span>
          <h1>
            {preview
              ? 'Phrase complete'
              : result.result === 'pass'
                ? 'Study passed'
                : result.result === 'practice'
                  ? 'Notes in place'
                  : 'Try a smaller step'}
          </h1>
          <p>
            {preview && result.trouble === undefined
              ? 'Connect your keyboard to take the check and save progress.'
              : result.message}
          </p>
          {!preview && <LeanNote ms={result.lean} />}
          {progressError}
          <div className="study-actions">
            {daily && (result.result === 'pass' || preview) ? (
              <>
                {more && !preview && (
                  <button
                    className="primary"
                    disabled={saving || !!failed}
                    onClick={() => more.start(elapsed.current.total)}
                  >
                    Next · {more.lesson.studies[more.index]!.title} <Icon name="arrow" />
                  </button>
                )}
                <button
                  className={more && !preview ? '' : 'primary'}
                  disabled={saving}
                  onClick={() => daily.leave(elapsed.current.total)}
                >
                  Continue daily <Icon name="arrow" />
                </button>
              </>
            ) : result.result === 'pass' || preview ? (
              <a className="action primary" href={saving || failed ? undefined : nextUrl}>
                {preview ? 'Preview' : 'Next'} · {nextTitle} <Icon name="arrow" />
              </a>
            ) : result.trouble !== undefined && total > 3 ? (
              <button
                className="primary"
                disabled={saving}
                onClick={() => reset(true, result.trouble)}
              >
                Loop the tricky part
              </button>
            ) : (
              <button className="primary" disabled={saving || busy} onClick={nextCheck}>
                {pace
                  ? (increase ? 'Move up' : 'Play with beat') + ' · ' + nextSpeed + ' bpm'
                  : 'Try without lights'}
              </button>
            )}
            {daily && result.result !== 'pass' && !preview && (
              <button
                disabled={saving}
                onClick={() => daily.leave(elapsed.current.total)}
              >
                Continue daily <Icon name="arrow" />
              </button>
            )}
            {preview && result.trouble !== undefined && total > 3 && (
              <button onClick={() => reset(true, result.trouble)}>
                Loop the tricky part
              </button>
            )}
            {!daily && preview && (
              <button disabled={busy} onClick={() => void connect()}>
                Connect MIDI
              </button>
            )}
            {!daily && result.result === 'retry' && pace && (
              <button
                disabled={saving}
                onClick={() => {
                  tempo(Math.max(24, Math.round(bpm * 0.8)));
                  reset(true);
                }}
              >
                Slow down
              </button>
            )}
            <button disabled={saving} onClick={() => reset(true)}>
              <Icon name="repeat" size={16} />
              Practise again
            </button>
          </div>
          {!!take?.notes.length && (
            <>
              <button
                className="quiet"
                aria-expanded={comparing}
                onClick={() => compare(!comparing)}
              >
                <Icon name="waveform" />
                {comparing ? 'Close comparison' : 'Compare with the example'}
              </button>
              {comparing && (
                <TakePlayer
                  first={{
                    notes: demonstration(study, bpm, lesson.kind === 'legato'),
                    spanMs: 0,
                    assisted: false,
                    corrections: 0,
                  }}
                  firstLabel={{ title: 'Example', detail: bpm + ' bpm' }}
                  latest={take}
                  latestLabel={{ title: 'Your take' }}
                />
              )}
            </>
          )}
        </section>
      ) : (
        <>
          <div className="study-head">
            <div>
              <div className="date-line">
                {review ? 'Review' : subjects[lesson.kind]} · Study {index + 1} of{' '}
                {lesson.studies.length}
              </div>
              <h1>{lesson.title}</h1>
            </div>
            <span>{study.title}</span>
          </div>
          {!clock && !busy && loop === undefined && (!hand.cursor || guided) && (
            <Guide
              id={'path/' + key}
              preview={preview}
              cue={
                wrong !== undefined && guided
                  ? 'Slow down just this change.'
                  : coaching[lesson.id]![0]
              }
              help={wrong !== undefined}
              auto={!review && !hand.cursor}
              before={() => {
                if (!guided && !ear) reset(true);
                else suspendTake();
              }}
              after={continueTake}
              build={() =>
                pathLesson(
                  lesson,
                  index,
                  bpm,
                  guided,
                  wrong !== undefined || cursor ? cursor : previous?.trouble,
                  previous?.trouble !== undefined && !cursor && wrong === undefined
                )
              }
            />
          )}
          <section className="study-focus">
            <div className="study-meter">
              {test && beat >= 0
                ? 'Beat ' + ((Math.floor(beat) % study.meter) + 1)
                : mode}{' '}
              · {progress} / {total}
              {loop !== undefined ? ' · Loop ' + (laps + 1) : ''}
            </div>
            <h2>{title}</h2>
            <p role="status">{tip}</p>
            {read && loop === undefined ? (
              <Staff cursor={cursor} study={current} />
            ) : (
              <div className="study-ribbon">
                {current.steps.slice(cursor, cursor + 5).map((st, i) => (
                  <div key={st.at} aria-current={!i ? 'step' : undefined}>
                    <small>
                      {pace ? beatLabel(st.at, current.meter) : i ? 'Next ' + i : 'Now'}
                    </small>
                    <b>{blind ? '?' : names(st.keys, study)}</b>
                  </div>
                ))}
              </div>
            )}
            <div className="study-line">
              <i style={{ width: (100 * cursor) / total + '%' }} />
            </div>
          </section>
          <div style={{ '--whites': board.whites } as React.CSSProperties}>
            <Instrument
              preview={preview}
              onKey={play}
              range={board.range}
              bindings={board.bindings}
              selected={hand.selected}
              guide={showKeys ? (listening ? target.keys : pending) : []}
              caption={preview ? 'Preview · Unsaved' : 'MIDI keyboard'}
            >
              {loop !== undefined
                ? 'Practice only'
                : pace
                  ? 'Target · ' + pace + ' bpm'
                  : 'At your pace'}
            </Instrument>
          </div>
          <div className="study-actions">
            <button
              disabled={busy}
              className={waiting ? 'primary' : ''}
              onClick={() => void listen()}
            >
              <Icon name={clock ? 'pause' : 'sound'} size={16} />
              {clock ? 'Stop' : 'Hear it'}
            </button>
            {loop !== undefined ? (
              <button className="primary" onClick={() => reset(true)}>
                Back to study
              </button>
            ) : (
              <>
                {!test && (
                  <button
                    aria-pressed={guided}
                    disabled={!!clock || busy}
                    onClick={() => reset(!guided)}
                  >
                    {guided ? 'Hide lights' : 'Show lights'}
                  </button>
                )}
                {pace && !preview && !test && (
                  <button
                    className="primary"
                    disabled={!!clock || busy}
                    onClick={() => void timeCheck()}
                  >
                    <Icon name="metronome" size={16} />
                    {bpm === pace ? 'Take check' : 'Play with beat'}
                  </button>
                )}
                {!test && (
                  <button disabled={busy} onClick={() => reset()}>
                    Restart
                  </button>
                )}
              </>
            )}
            <div className="study-speed">
              <button
                aria-label="Slower"
                disabled={!!clock || bpm <= 24}
                onClick={() => tempo(Math.max(24, bpm - 6))}
              >
                −
              </button>
              <button
                title="Reset to target tempo"
                disabled={!!clock}
                onClick={() => tempo(pace ?? 68)}
              >
                {bpm} bpm
              </button>
              <button
                aria-label="Faster"
                disabled={!!clock || bpm >= (pace ?? 96)}
                onClick={() => tempo(Math.min(pace ?? 96, bpm + 6))}
              >
                +
              </button>
            </div>
          </div>
          <div className="study-rule">
            {pace
              ? (spare
                  ? 'Pass with the right notes in time at ' +
                    pace +
                    ' bpm. ' +
                    (spare === 1 ? 'One slip is' : spare + ' slips are') +
                    ' fine.'
                  : 'Pass with every change on time at ' + pace + ' bpm.') +
                (lesson.kind === 'legato'
                  ? ' Briefly overlap at least half the changes.'
                  : '')
              : 'Pass with one clean phrase without lights.'}
            {preview && !daily && (
              <button
                className="quiet"
                disabled={!!clock || busy}
                onClick={() => void connect()}
              >
                Connect MIDI to save <Icon name="cable" size={15} />
              </button>
            )}
            {previous?.trouble !== undefined && loop === undefined && !clock && (
              <button className="quiet" onClick={() => reset(true, previous.trouble)}>
                Revisit change {previous.trouble + 1}
              </button>
            )}
          </div>
        </>
      )}
      {(problem || issue) && <p role="alert">{problem || issue}</p>}
    </div>
  );
}
