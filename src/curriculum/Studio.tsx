import { slips } from '../teaching/diagnosis.ts';
import { tuneUrl } from '../book/tunes.ts';
import { Guide } from '../teaching/Classroom.tsx';
import Hands, { Seat } from '../technique/Hands.tsx';
import '../technique/technique.css';
import {
  preparation,
  studyDetails,
  startingTempo,
  studyCue,
  nextTempo,
} from '../teaching/pathCoach.ts';
import { coaching, exampleStudy, pathLesson } from '../teaching/path.ts';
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
import { afterStudy, journey, type Target, type StudyAttempt } from './progress.ts';
import { afterMove, nextInLesson, passage, startStudy, type Focus } from './sequence.ts';
import { names, repair, repairStart, demonstration, beatLabel } from './patterns.ts';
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
    more?: (target: Target, elapsed: number) => void;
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
  const device = useMidiState();
  const [preview, setPreview] = useState(daily?.preview ?? !device.connectedInput);
  const [paused, pause] = useState(false);
  const intro = useMemo(
    () => preparation(lesson, index, exampleStudy(lesson, index)),
    [lesson, index]
  );
  const details = useMemo(() => studyDetails(lesson, study), [lesson, study]);
  const [start] = useState(() => startStudy(atStart, { lesson, index }, intro, now));
  const { last: previous, review } = start;
  const [loop, setLoop] = useState<Focus>(start.focus);
  const joining = typeof loop === 'object';
  const wider = afterMove({ lesson, index }, intro, loop);
  const warm = loop === 'prepare';
  const small = loop !== undefined;
  const normalLights = !review && lesson.kind !== 'ear' && lesson.kind !== 'read';
  const [guided, guide] = useState(
    small || (!start.carry && normalLights && previous?.mode !== 'timed')
  );
  const [bpm, tempo] = useState(start.bpm);
  const [increase, offerIncrease] = useState(false);
  const [heard, hear] = useState(false);
  const current = useMemo(
    () =>
      warm
        ? intro.study
        : typeof loop === 'number'
          ? repair(study, loop)
          : joining
            ? passage(study, loop)
            : study,
    [study, loop, warm, intro, joining]
  );
  // Anchor the keys to the whole study so the same letter plays the same
  // pitch through preparation, the full phrase and a repair.
  const board = useMemo(
    () =>
      keyboardFor(
        lesson.kind === 'ear'
          ? { ...study, steps: [...study.steps, ...intro.study.steps] }
          : study
      ),
    [lesson.kind, study, intro]
  );
  const offset =
    typeof loop === 'number' ? repairStart(study, loop) : joining ? loop.from : 0;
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
  const releasing = small && hand.cursor === current.steps.length;
  const detail =
    showKeys && !releasing
      ? warm
        ? intro.details[cursor]
        : details[offset + cursor]
      : undefined;
  const digits = detail?.digits;
  const mode = warm
    ? ear
      ? 'Separate example'
      : 'First move'
    : joining
      ? current.steps.length === 1
        ? 'One chord'
        : 'Join the phrase'
      : loop !== undefined
        ? 'Tricky change'
        : test
          ? 'Timing check'
          : guided
            ? 'Guided practice'
            : 'Independent';
  const spare = allowance(study.steps.length).slips;
  const more =
    daily?.more && !review
      ? nextInLesson({ lesson, index }, atStart.completed)
      : undefined;
  const next = stage.lessons[stage.lessons.indexOf(lesson) + 1];
  const here = atStart.stages.find((p) => p.stage === stage)!;
  const onward = afterStudy(here, key);
  const tune = here.optional
    ? undefined
    : here.tunes.find((t) => !t.passed && t.tune.lesson === lesson.id)?.tune;
  const nextUrl = !preview
    ? review && here.done
      ? '#/path'
      : onward.url
    : index + 1 < lesson.studies.length
      ? studyUrl(lesson, index + 1)
      : tune
        ? tuneUrl(tune)
        : next
          ? studyUrl(next, 0)
          : stageUrl(stage);
  const nextTitle = !preview
    ? review && here.done
      ? 'Your learning path'
      : onward.title
    : index + 1 < lesson.studies.length
      ? lesson.studies[index + 1]!.title
      : (tune?.title ?? next?.title ?? 'Stage project');
  const pending = target.keys.filter((k) => !hand.selected.includes(k));
  const targetNames = names(target.keys, current);

  function reset(hints = guided, spot?: Focus) {
    stop();
    cancel();
    setClock(undefined);
    offerIncrease(false);
    setLoop(spot);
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
        preparation: small ? (warm ? 'first' : joining ? 'join' : 'repair') : undefined,
        group: small && !warm ? { from: offset, size: current.steps.length } : undefined,
        repeatGroup: (small && !warm && hand.corrections > 0) || undefined,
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
    if (preview) reset(guided, loop);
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
      else if (releasing) reset(true, loop);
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
    if (!step && !small) return;
    if (input.event) events.current.push(input.event);
    const t = elapsed.current;
    if (t.last) t.ms += Math.min(10000, Math.max(0, input.ts - t.last));
    t.last = input.ts;
    if (!step) {
      hand.record({ ...input, ts: input.ts - breakTime.current.offset }, true);
      if (!hand.held.size)
        report({ result: 'practice', message: coaching[lesson.id]![1] }, t.ms);
      paint();
      return;
    }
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
        if (!small) {
          report(checkNotes(study, guided, hand.corrections, hand.lastMiss), t.ms);
        }
      }
    }
    paint();
  }
  const progress = cursor + 1;
  const total = current.steps.length;
  const eased = startingTempo(study, { result: 'retry', bpm });
  const nextSpeed =
    increase && pace
      ? nextTempo(pace, bpm)
      : pace && result?.result === 'retry'
        ? eased
        : bpm;
  const nextCheck = () => (pace && !preview ? void timeCheck(nextSpeed) : reset(false));
  function fix(at: number) {
    if (pace && result?.result === 'retry') tempo(eased);
    reset(true, ear ? 'prepare' : at);
  }
  const cue =
    typeof loop === 'number'
      ? offset + cursor === loop
        ? 'This was the tricky change. Find the keys before you play.'
        : 'Connect these notes gently. Keep the same space between beats.'
      : joining
        ? 'Keep the pulse steady as you join the notes.'
        : warm
          ? intro.action
          : studyCue(lesson, index);
  const title = releasing
    ? 'Let the keys rise'
    : waiting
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
  const tip = releasing
    ? 'Release the keys to finish this move.'
    : waiting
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
              ? correction(wrong, pending.length ? pending : target.keys, current)
              : 'You played ' +
                names([wrong], study) +
                '. Try again, or turn on key guides.'
            : hand.selected.length
              ? pending.length
                ? guided
                  ? 'Add ' + names(pending, current) + '.'
                  : 'Complete the chord.'
                : 'Strike the notes together.'
              : preview && guided && !warm && target.keys.length > 1
                ? 'Tap each highlighted note to build the chord.'
                : detail?.hint ||
                  (start.carry && !guided && !small && !cursor
                    ? 'Same shape, new notes. Try without lights or break it down.'
                    : cue);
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
      ) : small && result ? (
        <section className="study-end">
          <span className="date-line">
            {preview ? 'Preview · Unsaved' : 'Practice only'} · {current.title}
          </span>
          <h1>
            {intro.setup && warm
              ? 'You found middle C'
              : ear
                ? 'Now listen for it'
                : hand.corrections && !warm
                  ? 'Smooth out this group'
                  : wider?.size === total
                    ? total === 1
                      ? 'Add the middle note'
                      : 'Add the other notes'
                    : wider
                      ? 'Add a little more'
                      : 'Now join the phrase'}
          </h1>
          <p>
            {ear
              ? 'Listen for the same idea in a different example. The lights will be off.'
              : !warm && hand.corrections
                ? 'Try this group once without corrections, or move on when it feels easy.'
                : wider?.size === total
                  ? 'Keep the same shape. Play all the marked notes together.'
                  : wider
                    ? 'Keep the move you just played. Connect changes ' +
                      (wider.from + 1) +
                      '–' +
                      (wider.from + wider.size) +
                      ' at your pace.'
                    : result.message}
          </p>
          {progressError}
          <div className="study-actions">
            <button
              className={hand.corrections && !warm ? '' : 'primary'}
              disabled={saving || !!failed}
              onClick={() =>
                wider ? reset(true, wider) : reset(warm ? normalLights : true)
              }
            >
              {ear
                ? 'Go to listening study'
                : wider?.size === total
                  ? total === 1
                    ? 'Play the chord'
                    : 'Add the notes'
                  : wider
                    ? 'Join ' + wider.size + ' changes'
                    : 'Play the full study'}{' '}
              <Icon name="arrow" />
            </button>
            {wider && (
              <button disabled={saving} onClick={() => reset(normalLights)}>
                Full study
              </button>
            )}
            <button
              className={hand.corrections && !warm ? 'primary' : ''}
              disabled={saving}
              onClick={() => reset(true, loop)}
            >
              <Icon name="repeat" size={16} /> Repeat this move
            </button>
            {daily && (
              <button
                disabled={saving}
                onClick={() => daily.leave(elapsed.current.total)}
              >
                Continue daily
              </button>
            )}
          </div>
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
              : pace &&
                  bpm < pace &&
                  !increase &&
                  result.result === 'practice' &&
                  result.trouble === undefined
                ? 'Try the beat at ' +
                  bpm +
                  ' bpm. We’ll build up to ' +
                  pace +
                  ' together.'
                : result.message}
          </p>
          {!preview && <LeanNote ms={result.lean} />}
          {!silent &&
            lesson.kind !== 'ear' &&
            result.result !== 'pass' &&
            (result.problem || result.trouble !== undefined) && (
              <Guide
                id={'path/' + key}
                auto={false}
                preview={preview}
                cue="Try one small exercise, then reconnect the phrase."
                problem={
                  result.problem ??
                  slips(study.steps, take?.notes ?? [], hand.targets) ?? {
                    at: result.trouble!,
                  }
                }
                build={() => pathLesson(lesson, index, bpm, true, result.trouble)}
              />
            )}
          {progressError}
          <div className="study-actions">
            {daily && (result.result === 'pass' || preview) ? (
              <>
                {more && !preview && (
                  <button
                    className="primary"
                    disabled={saving || !!failed}
                    onClick={() => daily.more?.(more, elapsed.current.total)}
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
            ) : result.trouble !== undefined ? (
              <button
                className="primary"
                disabled={saving}
                onClick={() => fix(result.trouble!)}
              >
                {ear ? 'Try a similar example' : 'Practise the tricky part'}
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
            {preview && result.trouble !== undefined && (
              <button onClick={() => fix(result.trouble!)}>
                {ear ? 'Try a similar example' : 'Practise the tricky part'}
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
                  tempo(eased);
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
              <h1>
                {typeof loop === 'number'
                  ? 'Revisit change ' + (loop + 1)
                  : warm || joining
                    ? current.title
                    : lesson.title}
              </h1>
            </div>
            <span>{small ? lesson.title : study.title}</span>
          </div>
          {!clock &&
            !busy &&
            !releasing &&
            (!small || wrong !== undefined) &&
            (!hand.cursor || guided) && (
              <Guide
                id={
                  small
                    ? 'move/' + key + '/' + (joining ? current.title : loop)
                    : 'path/' + key
                }
                preview={preview}
                cue={
                  wrong !== undefined && guided
                    ? 'Slow down just this change.'
                    : coaching[lesson.id]![0]
                }
                help={wrong !== undefined}
                problem={
                  wrong !== undefined && !ear
                    ? { at: cursor, played: [wrong] }
                    : undefined
                }
                auto={!small && !review && !hand.cursor && !start.carry}
                before={() => {
                  if (!guided && !ear) reset(true);
                  else suspendTake();
                }}
                after={continueTake}
                build={() =>
                  small
                    ? {
                        title: current.title,
                        study: current,
                        showStaff: read,
                        joined: lesson.kind === 'legato',
                        separate: ear,
                        notes: demonstration(current, bpm, lesson.kind === 'legato'),
                        details: warm
                          ? intro.details
                          : details.slice(offset, offset + total),
                        focus: cursor,
                        why: coaching[lesson.id]![0],
                        action: cue,
                        listen: cue,
                        apply: coaching[lesson.id]![1],
                      }
                    : pathLesson(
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
            </div>
            <div className="study-coach">
              {warm && intro.setup && <Seat />}
              <div>
                <h2>{warm && intro.setup && !releasing ? 'Middle C · C4' : title}</h2>
                {detail?.finger && <strong>{detail.finger}</strong>}
                <p role="status">{tip}</p>
                {warm && intro.setup && (
                  <small>
                    Feet supported. Forearms near key height. Shoulders at rest.
                  </small>
                )}
              </div>
              {digits && (
                <Hands
                  hand={digits.left ? (digits.right ? 'Both' : 'Left') : 'Right'}
                  guide={digits}
                />
              )}
            </div>
            {read ? (
              <Staff cursor={cursor} study={current} />
            ) : (
              total > 1 && (
                <div className="study-ribbon">
                  {current.steps.slice(cursor, cursor + 5).map((st, i) => (
                    <div key={st.at} aria-current={!i ? 'step' : undefined}>
                      <small>
                        {pace ? beatLabel(st.at, current.meter) : i ? 'Next ' + i : 'Now'}
                      </small>
                      <b>{blind ? '?' : names(st.keys, current)}</b>
                    </div>
                  ))}
                </div>
              )
            )}
            {total > 1 && (
              <div className="study-line">
                <i
                  style={{ width: (100 * (releasing ? total : cursor)) / total + '%' }}
                />
              </div>
            )}
          </section>
          <div style={{ '--whites': board.whites } as React.CSSProperties}>
            <Instrument
              preview={preview}
              onKey={play}
              range={board.range}
              bindings={board.bindings}
              selected={hand.selected}
              guide={showKeys && !releasing ? (listening ? target.keys : pending) : []}
              caption={preview ? 'Preview · Unsaved' : 'MIDI keyboard'}
            >
              {loop !== undefined
                ? preview && target.keys.length > 1
                  ? 'Tap each lit key'
                  : 'Practice only'
                : pace
                  ? 'Target · ' + pace + ' bpm'
                  : 'At your pace'}
            </Instrument>
          </div>
          <div className="study-actions">
            <button
              disabled={busy || releasing}
              className={waiting ? 'primary' : ''}
              onClick={() => void listen()}
            >
              <Icon name={clock ? 'pause' : 'sound'} size={16} />
              {clock ? 'Stop' : 'Hear it'}
            </button>
            {loop !== undefined ? (
              <button onClick={() => reset(warm ? normalLights : true)}>
                {warm ? 'Skip to study' : 'Back to study'}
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
            {!small && (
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
            )}
          </div>
          <div className="study-rule">
            {small
              ? ear
                ? 'This example is different from your listening check.'
                : 'Take your time. Release the keys at the end.'
              : pace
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
            {!small && !clock && (
              <button
                className="quiet"
                onClick={() =>
                  reset(
                    true,
                    !ear && (wrong !== undefined || cursor > 0) ? cursor : 'prepare'
                  )
                }
              >
                {!ear && (wrong !== undefined || cursor > 0)
                  ? 'Focus on this change'
                  : 'Break it down'}
              </button>
            )}
            {!ear && previous?.trouble !== undefined && loop === undefined && !clock && (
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
