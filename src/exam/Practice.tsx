import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { session } from '../audio/index.ts';
import { beatLabel, demonstration, names } from '../curriculum/patterns.ts';
import { timedSpecification } from '../curriculum/check.ts';
import { Rehearsal } from '../daily/music.ts';
import { currentVisit } from '../daily/schedule.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import Keyboard from '../ear/Keyboard.tsx';
import { clip } from '../ear/music.ts';
import { arrangement } from '../reading/music.ts';
import Sheet from '../reading/Sheet.tsx';
import type { KeyInput } from '../first/Instrument.tsx';
import { gradeSet } from '../grade/set.ts';
import { midi, useMidiState, type NormalizedEvent } from '../midi.ts';
import { useAudition } from '../song/useAudition.ts';
import { store, useProgressStore } from '../store/index.ts';
import { markTimed, type Marks } from './check.ts';
import { paperNames } from './plan.ts';
import { practiceRecord, type Recovery, type PracticeAttempt } from './recovery.ts';
import { useTake, type Played } from './useStage.ts';

type Pending = { attempt: PracticeAttempt; events: NormalizedEvent[]; origin: number };
type TurnProps = {
  r: Recovery;
  preview: boolean;
  finish: (attempt: Pending) => void;
  reset: (message: string) => void;
};

function Turn({ r, preview, finish, reset }: TurnProps) {
  const guide = r.phase === 'guide';
  const cold = r.phase === 'return';
  const byEar = !guide && r.paper === 'ear';
  const listening = byEar ? r.spot.listening : undefined;
  const study = guide ? r.drill.study : r.spot.study;
  const page = !guide && r.spot.page;
  const score = useMemo(() => page && arrangement(page), [page]);
  const timed = r.bpm !== undefined;
  const bpm = r.bpm ?? study.bpm ?? 68;
  const [hand] = useState(() => new Rehearsal());
  const [cursor, move] = useState(0);
  const [active, listenForKeys] = useState(false);
  const [feedback, say] = useState('');
  const [heard, hear] = useState(false);
  const [playing, play] = useState(false);
  const { prepare, busy, issue } = useAudition();
  const events = useRef<NormalizedEvent[]>([]);
  const started = useRef(0);
  const closed = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const halt = () => reset('Paused. Start this short turn again whenever you’re ready.');
  function submit(input: NormalizedEvent[], origin: number, marks?: Marks) {
    if (closed.current) return;
    closed.current = true;
    const miss = marks && {
      focus: guide ? r.focus : (marks.focus ?? r.focus),
      index: guide ? r.index : (marks.trouble ?? r.index),
      cue: marks.cue,
    };
    const ms = Math.max(1, Math.min(120000, performance.now() - started.current));
    finish({
      attempt: practiceRecord(r, Date.now(), ms, !miss, miss),
      events: input,
      origin,
    });
  }
  function evaluated(p: Played) {
    if (!p.take.notes.length)
      return reset('No notes heard. Check the keyboard and try again.');
    const m = markTimed(study, 'exam-practice', bpm, p.origin, p.events, store.settings);
    submit(p.events, p.origin, m.accuracy === 1 && m.pulse === 1 ? undefined : m);
  }
  const take = useTake(study, bpm, preview, evaluated, halt, {
    active: active || playing,
    halt,
  });
  const running = active || take.running;
  const locked = busy || take.busy || playing;
  const modelRequired = byEar || (guide && timed);
  const canPlay = !modelRequired || heard;
  const notes = study.steps.flatMap((s) => s.keys);
  const at =
    timed && take.running ? study.steps.findLastIndex((s) => s.at <= take.beat) : cursor;
  const target = study.steps[Math.max(0, at)]!;
  async function model() {
    say('');
    if (!(await prepare(true))) return;
    const sound = session.playClip(
      listening
        ? clip(listening.prompt, r.bpm ?? listening.bpm)
        : demonstration(study, bpm)
    );
    if (!sound) return say('Sound couldn’t start. Please try again.');
    play(true);
    timer.current = window.setTimeout(
      () => {
        play(false);
        hear(true);
      },
      Math.max(0, sound.endsAtMs - performance.now())
    );
  }
  async function start() {
    say('');
    started.current = performance.now();
    if (timed) await take.begin();
    else if (await prepare(preview)) listenForKeys(true);
  }
  function playNote(input: KeyInput) {
    if (timed) return take.play(input);
    if (!active || closed.current) return;
    const step = study.steps[hand.cursor];
    if (!step) return;
    if (input.event) events.current.push(input.event);
    if (input.down && !step.keys.includes(input.pitch)) {
      const cue =
        'You played ' +
        names([input.pitch], study) +
        '. Aim for ' +
        names(step.keys, study) +
        '.';
      if (!guide)
        return submit(events.current, events.current[0]?.ts ?? started.current, {
          accuracy: 0,
          trouble: hand.cursor,
          focus: step.keys.length > 1 ? 'chord' : 'pitch',
          cue,
        });
      say(cue);
    }
    const matched = hand.play(input, step, preview, guide, true);
    if (matched) {
      say('');
      move(hand.cursor);
      if (hand.cursor === study.steps.length) {
        if (!guide && !preview && study.steps.length === 1 && step.keys.length > 1) {
          const spec = timedSpecification(
            study,
            'exam-practice',
            'exam-practice',
            bpm,
            started.current,
            store.settings
          );
          if (
            !gradeSet(events.current, {
              ...spec,
              grading: { ...spec.grading, graderId: 'set' },
            }).correct
          )
            return submit(events.current, started.current, {
              accuracy: 0,
              focus: 'chord',
              cue: 'The notes arrived separately. Try landing the shape together.',
            });
        }
        submit(events.current, started.current);
      }
    } else if (guide && hand.corrections >= 3) {
      submit(events.current, started.current, {
        accuracy: 0,
        focus: r.focus,
        cue: 'That move took a few tries. Let’s change the exercise.',
      });
    } else if (input.down && step.keys.length > 1 && step.keys.includes(input.pitch))
      say('Keep the group together.');
  }
  return (
    <>
      {score ? (
        <div className="read-paper">
          <Sheet score={score} bar={0} />
        </div>
      ) : (
        !byEar && (
          <ol className="repair-notes" aria-label="Practice notes">
            {study.steps.map((s, i) => (
              <li key={i} aria-current={guide && i === at ? 'step' : undefined}>
                <small>{timed ? beatLabel(s.at, study.meter) : i + 1}</small>
                {names(s.keys, study)}
              </li>
            ))}
          </ol>
        )
      )}
      <div className="read-coach">
        <div role="status">
          <strong>
            {playing
              ? 'Listen…'
              : take.count
                ? take.count
                : running
                  ? guide
                    ? names(target.keys, study)
                    : 'Your turn'
                  : !canPlay
                    ? 'Listen first'
                    : timed
                      ? bpm + ' bpm'
                      : 'At your pace'}
          </strong>
          <span>
            {issue ||
              take.error ||
              feedback ||
              (running
                ? guide
                  ? 'Follow the marked keys.'
                  : 'Play without the lights.'
                : timed
                  ? 'Count in for ' + study.meter + ' beats.'
                  : listening
                    ? listening.anchor
                    : byEar
                      ? 'Echo what you heard.'
                      : 'Take one move at a time.')}
          </span>
        </div>
        <div className="read-buttons">
          {running ? (
            <button onClick={timed ? take.halt : halt}>Pause</button>
          ) : (
            <>
              {(!cold || (byEar && !heard)) && (
                <button
                  className={!canPlay ? 'primary' : ''}
                  disabled={locked}
                  onClick={() => void model()}
                >
                  {heard ? 'Hear again' : 'Hear it'}
                </button>
              )}
              {canPlay && (
                <button
                  className="primary"
                  disabled={locked}
                  onClick={() => void start()}
                >
                  {timed ? 'Start count-in' : 'Start playing'}
                </button>
              )}
            </>
          )}
        </div>
      </div>
      <Keyboard
        preview={preview}
        play={playNote}
        range={listening?.range ?? [Math.min(...notes), Math.max(...notes)]}
        fixed
        disabled={true}
        connect={() => {}}
        guide={guide && !playing ? target.keys : undefined}
        selected={hand.selected}
        sharps={!study.flat}
        noteLabelsOnly
        caption={preview ? 'Screen · Unsaved' : 'MIDI · Practice only'}
      />
    </>
  );
}

export default function Practice({
  r,
  saved,
  visitRef,
}: {
  r: Recovery;
  saved: () => void;
  visitRef: RefObject<string | undefined>;
}) {
  const s = useProgressStore();
  const device = useMidiState();
  const preview = !device.connectedInput;
  const [busy, setBusy] = useState(false);
  const [pending, retry] = useState<Pending>();
  const [round, restart] = useState(0);
  const [message, say] = useState('');
  const [sample, show] = useState(false);
  const visit = currentVisit(s.settings.coach, usePracticeTime());
  const exit = visit ? '#/daily' : '#/exam?stage=' + r.stage;
  const reset = (message: string) => {
    say(message);
    restart((n) => n + 1);
  };
  async function save(p: Pending) {
    if (busy) return;
    if (preview && !pending) {
      show(true);
      say(
        p.attempt.repair.clean
          ? 'That worked on screen. Use MIDI to save this step.'
          : (p.attempt.repair.cue ?? 'Try once more.')
      );
      return;
    }
    if (!p.events.some((e) => e.type === 'on'))
      return reset('No keyboard notes received. Please try again.');
    setBusy(true);
    try {
      visitRef.current = await store.saveStudy(
        p.attempt,
        p.events,
        p.origin,
        visitRef.current
      );
      retry(undefined);
      say('');
      saved();
    } catch {
      retry(p);
    } finally {
      setBusy(false);
    }
  }
  const ended = r.waiting || r.ready;
  const step = r.phase === 'guide' ? 1 : r.phase === 'join' ? 2 : 3;
  return (
    <section className="read-desk repair">
      <div className="repair-head" aria-live="polite">
        <small>
          {paperNames[r.paper]} · {r.spot.location} ·{' '}
          {ended ? 'Practice saved' : 'Step ' + step + ' of 3'}
        </small>
        <h1>{r.title}</h1>
        {r.phase === 'guide' && !r.rest && <p className="repair-finding">{r.cue}</p>}
        {r.turns > 0 && r.phase === 'guide' && !r.rest && (
          <small>Different approach</small>
        )}
        <p>{r.action}</p>
        {r.spot.checkClock && step === 1 && (
          <a className="text-link" href="#/check">
            Consistent delay? Check keyboard timing
          </a>
        )}
      </div>
      {ended ? (
        <div className="read-buttons repair-exit">
          {r.ready && (
            <a className="action primary" href={r.link + '&fresh=' + r.lastTs}>
              Try a fresh paper
            </a>
          )}
          <a className={r.ready ? 'text-link' : 'action primary'} href={exit}>
            {visit ? 'Reflect & finish' : 'Back to papers'}
          </a>
        </div>
      ) : busy ? (
        <p role="status">Saving practice…</p>
      ) : pending ? (
        <div role="alert">
          Couldn’t save your turn.{' '}
          <button onClick={() => void save(pending)}>Retry save</button>
        </div>
      ) : (
        <>
          {message && (
            <p className="repair-message" role="status">
              {message}
            </p>
          )}
          {sample && preview ? (
            <div className="read-buttons repair-exit">
              <button
                onClick={() => {
                  show(false);
                  reset('');
                }}
              >
                Try again
              </button>
            </div>
          ) : (
            <Turn
              key={r.lastTs + '-' + round + '-' + preview}
              r={r}
              preview={preview}
              reset={reset}
              finish={(p) => void save(p)}
            />
          )}
          {preview && (
            <div className="repair-connect">
              <span>Screen practice won’t unlock the paper.</span>
              {device.status === 'ready' ? (
                <span>Plug in your MIDI keyboard to save this step.</span>
              ) : (
                <button
                  disabled={device.status === 'enabling'}
                  onClick={() => void midi.enable()}
                >
                  Connect MIDI
                </button>
              )}
              {device.error && <p role="alert">{device.error}</p>}
            </div>
          )}
        </>
      )}
      <details className="repair-how">
        <summary>When can I retest?</summary>
        <p>
          Practise one change, then play it in context without lights. Repeat it on MIDI
          on another day to open a fresh paper. Only a real paper can earn a pass.
        </p>
      </details>
    </section>
  );
}
