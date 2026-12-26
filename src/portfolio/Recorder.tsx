import { workUrl, type Work } from '../recital/programmes.ts';
import {
  useState,
  useMemo,
  useReducer,
  useEffectEvent,
  useEffect,
  useRef,
  type CSSProperties,
} from 'react';
import type { projectFor } from '../musicality/course.ts';
import type { TechniqueProject } from '../technique/course.ts';
import { barUrl } from '../song/skills/progress.ts';
import { selectionKey } from './focus.ts';
import Icon from '../Icon.tsx';
import { useScore } from '../song/editions/useScore.ts';
import { audio, session, useAudioTick } from '../audio/index.ts';
import { midi, useMidiState, type NormalizedEvent } from '../midi.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { store } from '../store/index.ts';
import { Rehearsal } from '../daily/music.ts';
import Instrument, { type KeyInput } from '../first/Instrument.tsx';
import { keyboardRange } from '../curriculum/check.ts';
import { useAudition } from '../song/useAudition.ts';
import { barLabel, hands, timedScore } from '../song/course/music.ts';
import Passage from './Passage.tsx';
import { pedalTrace } from '../performance/sound.ts';
import { trainingUrl } from '../performance/plan.ts';
import { artwork, piece } from '../song/catalog.ts';
import { name } from '../song/skills/bar.ts';
import { defaultTempo, material, selectionName } from './model.ts';
import {
  performanceOf,
  freeTrace,
  captureTimed,
  type Selection,
  type Performance,
} from './capture.ts';
import '../first/first.css';
import '../reading/reading.css';

export type Setup = {
  selection: Selection;
  bpm: number;
  timed: boolean;
  guides: boolean;
  recital?: Performance['recital'];
};
type Ready = Setup & { screen: boolean };
export type Recording = {
  performance: Performance;
  events: NormalizedEvent[];
  started: number;
};
export default function Recorder({
  brief,
  project,
  concert,
  initial,
  first,
  back,
  done,
}: {
  brief?: { href: string; cue: string; title: string };
  project?: TechniqueProject | ReturnType<typeof projectFor>;
  concert?: Work;
  initial: Setup;
  first: boolean;
  back?: () => void;
  done: (recording: Recording) => void;
}) {
  const [setup, set] = useState(initial);
  const [ready, arm] = useState<Ready>();
  const [message, report] = useState('');
  const [revision, revise] = useState(0);
  const device = useMidiState();
  const { busy, prepare, issue, listenScore, stop, listening } = useAudition();
  const { selection: s, bpm, guides } = setup;
  const screen = !device.connectedInput;
  const timed = setup.timed && !screen;
  useScore(s.song, s.full);

  const music = useMemo(() => material(s, bpm), [s, bpm]);
  function choose(selection: Selection, reset = false) {
    stop();
    report('');
    set({ ...setup, selection, bpm: reset ? defaultTempo(selection) : bpm });
  }
  async function start() {
    if (!(await prepare(screen))) return;
    report('');
    arm({ ...setup, screen, timed });
    window.scrollTo(0, 0);
  }
  if (ready)
    return (
      <Live
        key={revision}
        config={ready}
        done={done}
        restart={() => revise((n) => n + 1)}
        exit={(reason) => {
          report(reason);
          arm(undefined);
        }}
      />
    );

  const empty = !music.steps.length;
  if (brief)
    return (
      <>
        <a href={brief.href} className="text-link">
          ← Back to project
        </a>
        <h1>{brief.title}</h1>
        <section className="pf-cover" style={artwork(s.song)}>
          <small className="pf-label">
            {piece(s.song).title} · {barLabel(s)}
          </small>
          <p>{brief.cue}</p>
          {screen ? (
            <p>
              Connect a MIDI keyboard above, or return to the project to use an offline
              recording.
            </p>
          ) : (
            <div className="pf-row">
              <button
                className="primary"
                disabled={busy || empty}
                onClick={() => void start()}
              >
                <i className="pf-dot" /> Record at my pace
              </button>
            </div>
          )}
          <small>
            Play freely. Choose Finish performance after the last note. This is a
            listening take.
          </small>
          {(issue || message) && <p role="alert">{issue || message}</p>}
        </section>
      </>
    );
  const target =
    project && selectionKey(s) === selectionKey(project.selection) ? project : undefined;
  return (
    <>
      <div className="pf-row pf-between">
        <a
          href={concert ? workUrl(concert) : (project?.back ?? '#/journey')}
          className="text-link"
        >
          <Icon name="previous" size={15} />
          {concert
            ? 'My performance'
            : project
              ? project.back.startsWith('#/diploma')
                ? 'Diploma studio'
                : project.back.startsWith('#/musicality')
                  ? 'Musicality'
                  : 'Technique'
              : 'Journey'}
        </a>
        {back && <button onClick={back}>Back to takes</button>}
      </div>
      <h1>
        {setup.recital
          ? 'Mock recital'
          : target
            ? 'Try it in the piece'
            : first
              ? 'Performance portfolio'
              : 'Record a take'}
      </h1>
      <section className="pf-cover" style={artwork(s.song)}>
        <small className="pf-label">
          <Icon name="waveform" size={18} />
          {first ? 'Your first take' : 'Your next take'} · {barLabel(s)}
        </small>
        <h2>{piece(s.song).title}</h2>
        <p>
          {setup.recital
            ? setup.recital === 'audience'
              ? 'Invite a listener. Announce your piece. ' +
                (timed
                  ? 'Listen for the count-in.'
                  : 'You’ll have five seconds to settle before the first note.')
              : 'One uninterrupted performance. Take a breath, hear the first beat and play through slips.'
            : target
              ? target.goal
              : first
                ? 'Start small. Play the passage twice and hear what changed.'
                : 'Keep the same passage to compare it with an earlier take.'}
        </p>
        <div className="pf-row">
          <button
            className="primary"
            disabled={busy || empty}
            onClick={() => void start()}
          >
            <i className="pf-dot" />
            {setup.recital ? 'Begin recital' : 'Record ' + barLabel(s).toLowerCase()}
          </button>
          <button
            disabled={busy || empty}
            onClick={() => void listenScore(s.song, music.example)}
          >
            <Icon name={listening ? 'pause' : 'sound'} size={16} />
            {listening ? 'Stop' : 'Hear score'}
          </button>
        </div>
        <small>
          {screen
            ? 'On-screen piano · Connect MIDI for timing feedback'
            : timed
              ? 'MIDI · Play through the click'
              : 'MIDI · At your own pace'}{' '}
          · {hands[s.part]}
        </small>
      </section>
      {setup.recital && (
        <p>
          Notes stay hidden.{' '}
          {timed
            ? 'Stay with the click. Incomplete takes are for listening only.'
            : 'Choose Finish performance after your last note. This take is for listening only.'}
        </p>
      )}
      <a
        className="text-link"
        href={trainingUrl(s, setup.recital ? 'recital' : 'repair')}
      >
        Performance studio <Icon name="arrow" size={15} />
      </a>
      {target?.back.startsWith('#/musicality') && (
        <p>
          Here you can compare timing and releases. Use At the piano in Musicality to
          record real dynamics, balance and pedal.
        </p>
      )}
      {target && (
        <a href={barUrl(target.place)} className="text-link">
          Open the full piece <Icon name="arrow" size={15} />
        </a>
      )}
      <section className="pf-panel pf-config">
        {concert ? (
          <p>
            {selectionName(s)} ·{' '}
            {timed
              ? 'Play every bar to link your take to this programme.'
              : 'Listening only. Use timed MIDI or choose a live review.'}{' '}
            {!timed && (
              <a className="text-link" href={workUrl(concert) + '&live'}>
                Live review
              </a>
            )}
          </p>
        ) : (
          <Passage selection={s} choose={choose} />
        )}
        {empty && (
          <p role="status">
            This hand is resting. Try the other hand or add another bar.
          </p>
        )}
        <div className="pf-row">
          {!screen &&
            [false, true].map((beat) => (
              <button
                key={String(beat)}
                aria-pressed={timed === beat}
                onClick={() => {
                  stop();
                  set({ ...setup, timed: beat });
                }}
              >
                {beat && <Icon name="metronome" size={16} />}
                {beat ? 'With beat' : 'Own pace'}
              </button>
            ))}
          {!setup.recital && (
            <button
              aria-pressed={guides}
              onClick={() => set({ ...setup, guides: !guides })}
            >
              <Icon name="piano" size={16} />
              {guides ? 'Guides on' : 'Guides off'}
            </button>
          )}
          <label className="pf-slider">
            {timed ? 'Click' : 'Example'} · {bpm} bpm
            <input
              aria-label="Tempo"
              type="range"
              min={24}
              max={180}
              value={bpm}
              onChange={(e) => {
                stop();
                set({ ...setup, bpm: Number(e.target.value) });
              }}
            />
          </label>
        </div>
      </section>
      {(issue || message) && <p role="alert">{issue || message}</p>}
      {first && (
        <p className="pf-help">
          Listen back before you keep a take. Saved performances stay in this browser and
          travel with your backup. Screen takes stay separate from MIDI progress.
        </p>
      )}
    </>
  );
}

function Live({
  config,
  done,
  restart,
  exit,
}: {
  config: Ready;
  done: (r: Recording) => void;
  restart: () => void;
  exit: (reason: string) => void;
}) {
  const { selection: s, screen, bpm, timed, recital } = config;
  const [hand] = useState(() => new Rehearsal());
  // A silent stage entrance, independent of the musical count-in and grader.
  const [entrance, settle] = useState(recital === 'audience' && !timed ? 5 : 0);
  useEffect(() => {
    if (!entrance) return;
    const timer = window.setTimeout(() => settle(entrance - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [entrance]);
  const [guides, show] = useState(config.guides);
  const [paused, pause] = useState(false);
  const [wrong, miss] = useState<number>();
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [start, begin] = useState<number>();
  const events = useRef<NormalizedEvent[]>([]);
  const closed = useRef(false);
  const pedal = useEffectEvent((event: NormalizedEvent) => {
    if (
      !entrance &&
      !paused &&
      !closed.current &&
      event.type === 'cc' &&
      event.cc?.num === 64
    )
      events.current.push(event);
  });
  useEffect(() => (screen ? undefined : midi.subscribe((e) => pedal(e))), [screen]);
  const device = useMidiState();
  const music = useMemo(() => material(s, bpm), [s, bpm]);
  const { steps } = music;
  const tick = useAudioTick(timed, 32);
  const countIn = music.meter - music.pickup;
  const beat =
    start === undefined ? -countIn : Math.max(-countIn, ((tick - start) * bpm) / 60000);
  const cursor = timed
    ? Math.max(
        0,
        steps.findLastIndex((t) => t.at <= beat)
      )
    : Math.min(hand.cursor, steps.length - 1);
  const target = steps[cursor]!;
  const ringing = !timed && hand.cursor === steps.length;
  // Keep short passages still and change position only for wider passages.
  const board = useMemo(() => {
    let keys = steps.flatMap((t) => t.keys);
    if (!recital && Math.max(...keys) - Math.min(...keys) > 26)
      keys = steps.filter((t) => t.bar === target.bar).flatMap((t) => t.keys);
    return keyboardRange(Math.min(...keys), Math.max(...keys));
  }, [steps, target.bar, recital]);
  const wanted = target.keys.filter((k) => !hand.selected.includes(k));
  function stop() {
    session.stopPulse();
    session.panic();
  }
  function finish() {
    if (closed.current) return;
    closed.current = true;
    stop();
    const raw = events.current;
    let capture;
    if (timed && start !== undefined) {
      const end = start + (music.beats * 60000) / bpm;
      const spec = timedScore(s.song, music, bpm, start, store.settings.splitPoint);
      const grade = gradeSequence(raw, spec);
      capture = captureTimed(
        steps,
        raw,
        grade.perEvent,
        start,
        end,
        bpm,
        spec.grading.tolerances?.chordClusterMs
      );
      if (!capture && !recital) {
        exit('Play through every bar for a timed take. You can switch to your own pace.');
        return;
      }
      if (capture) capture.take.assisted = guides;
    }
    if (!capture) {
      hand.releaseAll(performance.now());
      const take = hand.take();
      if (!take.notes.length) {
        exit('No notes heard. Start when you’re ready.');
        return;
      }
      capture = {
        take,
        trace: recital
          ? { bars: [], changes: steps.length, faults: [] }
          : freeTrace(hand, steps, take),
      };
    }
    done({
      performance: {
        recital,
        pedal: pedalTrace(
          raw,
          start,
          start === undefined ? undefined : start + (music.beats * 60000) / bpm
        ),
        ...performanceOf(
          s,
          capture.take,
          capture.trace,
          bpm,
          screen ? 'screen' : 'midi',
          Date.now()
        ),
      },
      events: raw,
      started: start ?? raw[0]?.ts ?? 0,
    });
  }
  const end = useEffectEvent(finish);
  function suspend() {
    if (ringing) {
      finish();
      return;
    }
    stop();
    if (recital) {
      closed.current = true;
      exit('Performance stopped. Nothing was saved.');
      return;
    }
    if (timed) {
      exit('Timed take stopped. Start again when you’re ready.');
      return;
    }
    hand.suspend(performance.now());
    pause(true);
  }
  const interrupt = useEffectEvent(suspend);
  const failed = useEffectEvent(() =>
    exit('Couldn’t start the click. Try again at your own pace.')
  );
  useEffect(() => {
    const previous = audio.mode;
    session.setMode('dry');
    const off = screen ? undefined : midi.onDisconnect(() => interrupt());
    const hidden = () => {
      if (document.hidden) interrupt();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.repeat) interrupt();
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('keydown', escape);
    const frame = timed
      ? requestAnimationFrame(() => {
          const plan = session.startPulse({
            bpm,
            beats: music.beats,
            beatsPerBar: music.meter,
            pickupBeats: music.pickup,
            countInBeats: countIn,
          });
          if (plan) begin(plan.gridStartMs);
          else failed();
        })
      : undefined;
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      stop();
      session.setMode(previous);
      off?.();
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('keydown', escape);
    };
  }, [timed, music, bpm, screen, countIn]);
  useEffect(() => {
    if (!ringing && start === undefined) return;
    const id = window.setTimeout(
      () => end(),
      start === undefined
        ? 3000
        : Math.max(0, start + (music.beats * 60000) / bpm - performance.now())
    );
    return () => window.clearTimeout(id);
  }, [start, ringing, music, bpm]);
  function input(key: KeyInput) {
    if (entrance || paused || closed.current) return;
    if (key.event) events.current.push(key.event);
    if (recital) {
      if (
        !timed ||
        (start !== undefined &&
          key.ts >= start - 100 &&
          key.ts <= start + (music.beats * 60000) / bpm)
      )
        hand.record(key, false);
      if (!timed) redraw();
      return;
    }
    if (timed) return;
    if (hand.cursor === steps.length) {
      if (!key.down) hand.release(key.pitch, key.ts);
      if (!hand.held.size) finish();
      return;
    }
    const cue = steps[hand.cursor]!;
    if (key.down) miss(cue.keys.includes(key.pitch) ? undefined : key.pitch);
    if (hand.play(key, cue, screen, guides, true, cue.held)) {
      miss(undefined);
      if (hand.cursor === steps.length && !hand.held.size) {
        finish();
        return;
      }
    }
    redraw();
  }
  return (
    <>
      <div className="pf-row pf-between">
        <button onClick={() => exit('')}>
          <Icon name="previous" size={15} />
          Setup
        </button>
        <span>{piece(s.song).title}</span>
        {!paused && !recital && (
          <button onClick={suspend} disabled={ringing}>
            {timed ? 'Stop' : 'Pause'}
          </button>
        )}
      </div>
      {recital ? (
        <>
          <section className="pf-cover pf-centre" style={artwork(s.song)}>
            <small className="pf-label">
              <i className="pf-dot" />
              {recital === 'audience' ? 'With a listener' : 'Solo'} · Mock recital
            </small>
            <h2 className="train-counter">
              {entrance
                ? 'Take a breath · ' + entrance
                : timed && beat < 0
                  ? 'Count in · ' + Math.ceil(-beat)
                  : 'One take'}
            </h2>
            <p>
              {entrance
                ? 'Picture your first note. Wait for the countdown.'
                : timed
                  ? 'Keep the pulse. Listen ahead.'
                  : 'Play through to the end, even if you miss a note.'}
            </p>
            {timed ? (
              <progress
                aria-label="Recital progress"
                value={Math.max(0, beat)}
                max={music.beats}
              />
            ) : (
              <button
                className="primary"
                disabled={!hand.targets.length}
                onClick={finish}
              >
                Finish performance
              </button>
            )}
          </section>
          <div
            className="read-board"
            style={{ '--whites': board.whites } as CSSProperties}
          >
            <Instrument
              preview={screen}
              onKey={input}
              caption={screen ? 'Screen take' : 'MIDI keyboard'}
              range={board.range}
              bindings={board.bindings}
              guide={[]}
              selected={[]}
            />
          </div>
          <div className="pf-row pf-centre">
            <button onClick={suspend}>End without saving</button>
          </div>
        </>
      ) : paused ? (
        <section className="pf-panel pf-centre">
          <h2>Take a breath</h2>
          <p>
            {!screen && !device.connectedInput
              ? 'Reconnect your MIDI keyboard.'
              : 'Your place is saved for this take.'}
          </p>
          <button
            className="primary"
            disabled={!screen && !device.connectedInput}
            onClick={() => {
              hand.resume(performance.now());
              pause(false);
            }}
          >
            Resume
          </button>
        </section>
      ) : (
        <>
          <section className="pf-cover pf-centre" style={artwork(s.song)}>
            <small className="pf-label">
              <i className="pf-dot" />
              {timed && beat < 0
                ? 'Count in'
                : !timed && !hand.cursor
                  ? 'Ready'
                  : 'Recording'}{' '}
              · Bar {target.bar} · {cursor + 1} of {steps.length}
            </small>
            <h2>
              {ringing
                ? 'Let it ring'
                : timed && beat < 0
                  ? Math.ceil(-beat)
                  : target.keys.map((p) => name(p)).join(' + ')}
            </h2>
            <p role="status">
              {ringing
                ? 'Lift your hands to hear your take.'
                : timed
                  ? 'Follow the click. Keep going through slips.'
                  : wrong !== undefined
                    ? 'You played ' +
                      name(wrong) +
                      '. Try ' +
                      wanted.map((n) => name(n)).join(' + ') +
                      '.'
                    : screen && target.keys.length > 1
                      ? 'Tap the keys together or one at a time.'
                      : !cursor
                        ? 'Start when you’re ready. The piano waits for you.'
                        : 'Keep playing at your pace.'}
            </p>
            <progress
              aria-label="Take progress"
              value={timed ? Math.max(0, beat) : hand.cursor}
              max={timed ? music.beats : steps.length}
            />
          </section>
          <div
            className="read-board"
            style={{ '--whites': board.whites } as CSSProperties}
          >
            <Instrument
              preview={screen}
              onKey={input}
              caption={screen ? 'Screen take' : 'MIDI keyboard'}
              range={board.range}
              bindings={board.bindings}
              guide={guides && !ringing ? wanted : []}
              selected={hand.selected}
            >
              {hands[s.part]}
            </Instrument>
          </div>
          <div className="pf-row pf-centre">
            {!timed && (
              <button
                disabled={ringing}
                aria-pressed={guides}
                onClick={() => show(!guides)}
              >
                {guides ? 'Hide guides' : 'Show guides'}
              </button>
            )}
            <button disabled={ringing} onClick={restart}>
              <Icon name="repeat" size={16} />
              Start over
            </button>
            <small>{selectionName(s)}</small>
          </div>
        </>
      )}
    </>
  );
}
