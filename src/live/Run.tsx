import { compactScore } from '../keyboard/range.ts';
import { useEffect, useRef, useState } from 'react';
import { store } from '../store/index.ts';
import { forecast } from '../concert/plan.ts';
import { midi, useMidiState, type NormalizedEvent } from '../midi.ts';
import { useScore } from '../song/editions/useScore.ts';
import ConnectButton from '../ConnectButton.tsx';
import { trainingUrl } from '../performance/plan.ts';
import { observe, scope } from './evidence.ts';
import {
  feelings,
  needsMark,
  rooms,
  sessionUrl,
  settle,
  wholeRun,
  type Step,
  type Feeling,
} from './path.ts';
import { locationOf, type Project, type Entry } from './plan.ts';
import Report, { type Attempt } from './Report.tsx';

function Stage({
  p,
  step,
  enabled,
  done,
  back,
}: {
  p: Project;
  step: Step;
  enabled: boolean;
  done: (v: Attempt) => void;
  back: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cueText = useRef<HTMLHeadingElement>(null);
  const [cue, signal] = useState(false);
  const [start] = useState(() => {
    const ts = Date.now();
    return {
      ts,
      clock: performance.now(),
      forecast:
        step === 'stage' ? forecast(store.settings, store.sessions, p, ts) : undefined,
    };
  });
  const closed = useRef(false);
  const events = useRef<NormalizedEvent[]>([]);
  const invalid = useRef(false);
  const interrupted = useRef(false);
  useEffect(() => {
    const screen = dialog.current!;
    screen.showModal();
    cueText.current?.focus({ preventScroll: true });
    const off = enabled
      ? midi.subscribe((e) => {
          if (!closed.current && !invalid.current && e.ts >= start.clock)
            events.current.push(e);
        })
      : undefined;
    const unplug = enabled
      ? midi.onDisconnect(() => {
          invalid.current = true;
        })
      : undefined;
    const hide = () => {
      if (document.hidden) {
        invalid.current = true;
        if (step === 'noise') interrupted.current = true;
      }
    };
    document.addEventListener('visibilitychange', hide);
    const timer =
      step === 'noise'
        ? window.setTimeout(() => signal(true), 4000 + Math.floor(Math.random() * 3500))
        : undefined;
    return () => {
      window.clearTimeout(timer);
      off?.();
      unplug?.();
      document.removeEventListener('visibilitychange', hide);
      screen.close();
    };
  }, [enabled, start, step]);
  function end(stopped: boolean) {
    if (closed.current) return;
    closed.current = true;
    const now = performance.now();
    const evidence = !enabled
      ? {}
      : invalid.current
        ? { issue: 'MIDI was interrupted. Only your reflection is available.' }
        : observe(p, step, events.current, now, start.ts, compactScore(store.settings));
    done({
      ts: start.ts,
      forecast: start.forecast,
      duration: Math.round((now - start.clock) / 1000),
      evidence,
      stopped,
      interrupted: interrupted.current,
    });
  }
  return (
    <dialog
      className="ls-stage"
      ref={dialog}
      aria-label="At the piano"
      onCancel={(e) => {
        e.preventDefault();
        end(true);
      }}
    >
      <div className="ls-stage-body">
        <span className="mu-label">{p.title}</span>
        <div className="ls-stage-focus" aria-live="polite">
          <span className="ls-light" data-signal={cue} aria-hidden="true" />
          <h1 ref={cueText} tabIndex={-1}>
            {step === 'noise'
              ? cue
                ? 'Pause. Find your way back.'
                : 'Play until the cue'
              : wholeRun(step)
                ? p.intention
                : rooms[step].goal}
          </h1>
          {cue && <p>Continue from {locationOf(p)}. Play through the next phrase.</p>}
        </div>
        <div className="mu-stack">
          <div className="mu-row">
            <button
              className="primary"
              disabled={step === 'noise' && !cue}
              onClick={() => end(false)}
            >
              I finished
            </button>
            <button className="text-link" onClick={() => end(true)}>
              Stop here
            </button>
          </div>
          {enabled && <small>Listening to MIDI · Save only if you choose</small>}
          <button className="text-link" onClick={back}>
            Discard and leave
          </button>
        </div>
      </div>
    </dialog>
  );
}

function Settle({
  feeling,
  p,
  proceed,
  back,
}: {
  feeling: Feeling;
  p: Project;
  proceed: () => void;
  back: () => void;
}) {
  const [i, set] = useState(0);
  const prompts = [
    [
      'Arrive',
      'Feel your feet on the floor. Let your hands rest. Take one easy breath at your own pace.',
    ],
    ['Find your focus', settle(feeling, locationOf(p))],
    [
      'Hear it first',
      'Imagine the first few sounds at a comfortable pace. Let the room wait until you’re ready.',
    ],
  ];
  return (
    <section className="mu-panel ls-ritual">
      <span className="mu-label">Settle in · {i + 1} of 3</span>
      <div className="ls-halo" aria-hidden="true">
        <i />
      </div>
      <h2>{prompts[i]![0]}</h2>
      <p>{prompts[i]![1]}</p>
      <button className="primary" onClick={() => (i < 2 ? set(i + 1) : proceed())}>
        {i === 2 ? 'Step to the piano' : 'Continue'} →
      </button>
      <button className="text-link" onClick={back}>
        Back to preparation
      </button>
    </section>
  );
}
export default function Run({
  p,
  reminders,
  step,
  edit,
  finish,
}: {
  p: Project;
  reminders: Entry[];
  step: Step;
  edit: () => void;
  finish: (ts: number) => void;
}) {
  const room = rooms[step];
  const [phase, set] = useState<'prepare' | 'settle' | 'stage'>('prepare');
  const [feeling, choose] = useState<Feeling>();
  const [attempt, review] = useState<Attempt>();
  const [enabled, listen] = useState(false);
  const device = useMidiState();
  const canRecord = !!p.song && (wholeRun(step) || step === 'blank');
  const target = scope(p, true, compactScore(store.settings));
  const reminder = reminders.find((n) => n.before === feeling);
  useScore(enabled ? p.song : undefined);
  function go(next: typeof phase) {
    set(next);
    window.scrollTo(0, 0);
  }
  if (attempt && feeling)
    return (
      <Report
        attempt={attempt}
        p={p}
        step={step}
        before={feeling}
        finish={finish}
        back={() => {
          review(undefined);
          go('prepare');
        }}
      />
    );
  if (phase === 'stage')
    return (
      <Stage
        step={step}
        p={p}
        enabled={enabled}
        done={(a) => {
          review(a);
          window.scrollTo(0, 0);
        }}
        back={() => go('prepare')}
      />
    );
  if (phase === 'settle' && feeling)
    return (
      <Settle
        p={p}
        feeling={feeling}
        proceed={() => go('stage')}
        back={() => go('prepare')}
      />
    );
  return (
    <>
      <div className="mu-stack">
        <span className="mu-label">
          {p.title} · {room.label}
        </span>
        <h1>{room.title}</h1>
      </div>
      <section className="mu-panel ls-brief">
        <p>{room.setup}</p>
        {(step === 'group' || step === 'stage') && (
          <details>
            <summary>Planning a concert check?</summary>
            <p>
              Invite a teacher or performing pianist and a separate listener. Use a
              responsive piano with a pedal. Play the full programme in order. Ask the
              listener for feedback first, then pass the screen to the specialist after
              saving. Only the first audience run each day counts.
            </p>
          </details>
        )}
        {(needsMark(step) || wholeRun(step)) && (
          <div className="ls-landing">
            <span className="mu-label">Your way back in</span>
            <b>{locationOf(p)}</b>
            <button className="text-link" onClick={edit}>
              Change landmark
            </button>
          </div>
        )}
        {wholeRun(step) && (
          <details>
            <summary>Before you walk on</summary>
            {p.order && (
              <ol>
                {p.order.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ol>
            )}
            <ul>
              <li>Check the bench, pedals, volume and the opening sound.</li>
              <li>
                Prepare the score, page turns and the order of pieces. Silence
                notifications.
              </li>
              <li>
                If a note goes missing, carry the pulse forward. If the music disappears,
                take a moment and rejoin at your landmark.
              </li>
              <li>Stay with the last sound, then look up and acknowledge the room.</li>
            </ul>
          </details>
        )}
      </section>
      <section className="mu-panel ls-feel">
        <h3>How do you feel right now?</h3>
        <div className="mu-row">
          {(Object.keys(feelings) as Feeling[]).map((k) => (
            <button key={k} aria-pressed={feeling === k} onClick={() => choose(k)}>
              {feelings[k]}
            </button>
          ))}
        </div>
        <p role="status">
          {feeling
            ? settle(feeling, locationOf(p))
            : 'Nerves are welcome. This check never affects your progress.'}
        </p>
        {reminder && (
          <blockquote>
            Your note from a previous run<p>{reminder.note}</p>
          </blockquote>
        )}
        {canRecord && (
          <details>
            <summary>
              {step === 'blank' ? 'Check the first keys' : 'Record this performance'} with
              MIDI · optional
            </summary>
            <div className="mu-stack ls-option">
              <small>
                {target?.full
                  ? target.compact
                    ? '61-key copy · '
                    : 'As written · '
                  : ''}
                {step === 'blank'
                  ? 'Compares the first few attacks to your selected edition. Leave this off for a different score.'
                  : 'Play at your own pace using your selected edition. You can keep the take in Portfolio after playing. No click or timing grade.'}
              </small>
              {!device.connectedInput ? (
                <ConnectButton />
              ) : (
                <label className="ls-tick">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => listen(e.target.checked)}
                  />
                  {step === 'blank' ? 'Check my entry' : 'Capture MIDI for this run'}
                </label>
              )}
              {enabled && !device.connectedInput && (
                <button onClick={() => listen(false)}>Continue without MIDI</button>
              )}
            </div>
          </details>
        )}
        <div className="mu-row">
          <button
            className="primary"
            disabled={!feeling || (enabled && !device.connectedInput)}
            onClick={() => go('settle')}
          >
            Settle in →
          </button>
          <button
            disabled={!feeling || (enabled && !device.connectedInput)}
            onClick={() => go('stage')}
          >
            Ready to play
          </button>
        </div>
        {step !== 'opening' && (
          <a href={sessionUrl(p.key, 'opening')} className="text-link">
            Make it smaller · Just the opening →
          </a>
        )}
      </section>
      {target && needsMark(step) && (
        <a className="text-link" href={trainingUrl(target, 'recover')}>
          Practise the return in Performance studio →
        </a>
      )}
    </>
  );
}
