import { useEffect, useRef, useState } from 'react';
import { midi, useMidiState } from '../midi.ts';
import ConnectButton from '../ConnectButton.tsx';
import type { Study } from './course.ts';
import {
  assessment,
  flight,
  measure,
  pattern,
  paces,
  instructions,
  type Reading,
  type Input,
  type Contact,
  type Pace,
  type Pattern,
} from './cues.ts';

function Stage({
  run,
  variation,
  finish,
  stop,
}: {
  run: Pattern;
  variation: number;
  finish: (r: Reading) => void;
  stop: (why?: string) => void;
}) {
  const [elapsed, tick] = useState(0);
  const [count, show] = useState(0);
  const surface = useRef<HTMLButtonElement>(null);
  const accept = useRef<
    ((source: Input, when: number, key: string, down: boolean) => void) | undefined
  >(undefined);
  const callbacks = useRef({ finish, stop });
  useEffect(() => {
    callbacks.current = { finish, stop };
  });
  useEffect(() => {
    const panel = surface.current!;
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'center', behavior: 'instant' });
    const start = performance.now();
    let frame = 0,
      previous = start;
    let input: Input | undefined, held: string | undefined, port: string | undefined;
    const events: Contact[] = [];
    let done = false;
    function abort(
      reason = 'Paused when you left the exercise. Start again when ready.'
    ) {
      if (done) return;
      done = true;
      callbacks.current.stop(reason);
    }
    const take = (source: Input, when: number, key: string, down: boolean) => {
      const at = when - start;
      if (done || at < 0 || at > run.end || (input && input !== source)) return;
      if (!down && key !== held) return;
      if (down && held === key) return;
      if (down && held) {
        abort('Use one key or finger at a time.');
        return;
      }
      input = source;
      held = down ? key : undefined;
      if (down || run.kind === 'cut') {
        events.push({ at, action: down ? 'press' : 'lift' });
        show(events.length);
      }
    };
    accept.current = take;
    const off = midi.subscribe((e) => {
      if (e.type === 'cc' || (input && input !== 'midi')) return;
      if (e.type === 'off' && !held) return;
      const device = e.portId + '/' + e.channel;
      if (e.tsSynthetic || !Number.isFinite(e.ts) || (port && device !== port)) {
        abort('Timing was unclear. Use one MIDI input or try the pad.');
        return;
      }
      port = device;
      take('midi', e.ts, String(e.pitch), e.type === 'on');
    });
    const disconnect = midi.onDisconnect(() => {
      if (input === 'midi') abort('Keyboard disconnected. Reconnect or try the pad.');
    });
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        abort('');
        return;
      }
      if (e.code !== 'Space' || e.target !== panel) return;
      e.preventDefault();
      if (!e.repeat) take('space', e.timeStamp, 'space', e.type === 'keydown');
    };
    function paint(now: number) {
      if (done) return;
      if (now - previous > 280) {
        abort('The cue display paused. Start again for reliable timing.');
        return;
      }
      previous = now;
      const at = now - start;
      if (at >= run.end) {
        if (!input) {
          abort('No taps yet. Tap the pad or press Space when a gold dot lands.');
          return;
        }
        done = true;
        callbacks.current.finish(measure(run, events, input, variation));
        return;
      }
      tick(at);
      frame = requestAnimationFrame(paint);
    }
    const hide = () => {
      if (document.hidden) abort();
    };
    const blur = () => abort();
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', hide);
    frame = requestAnimationFrame(paint);
    return () => {
      done = true;
      accept.current = undefined;
      cancelAnimationFrame(frame);
      off();
      disconnect();
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [run, variation]);
  const { index, beat, fraction } = flight(run, elapsed);
  const y = 119 - 92 * Math.sin(fraction * Math.PI);
  const x = 140 + (index % 2 === 0 ? 1 : -1) * Math.sin(fraction * Math.PI * 2) * 44;
  return (
    <section className="en-stage mu-panel">
      <div className="mu-row mu-between">
        <span className="mu-label">Silent cue · {count} responses</span>
        <button onClick={() => stop()}>Stop</button>
      </div>
      <button
        className="en-pad"
        ref={surface}
        data-cue={beat.action ?? 'rest'}
        aria-label="Tap on a gold landing or use Space"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          accept.current?.('screen', e.timeStamp, String(e.pointerId), true);
        }}
        onPointerUp={(e) =>
          accept.current?.('screen', e.timeStamp, String(e.pointerId), false)
        }
        onPointerCancel={() => stop('Tap interrupted. Try one more time.')}
      >
        <div className="en-steps" aria-hidden>
          {run.beats.map((b, i) => (
            <span
              key={i}
              data-cue={b.action ?? 'rest'}
              data-state={i === index ? 'active' : i < index ? 'past' : 'next'}
            >
              {b.action === 'press' ? '●' : b.action === 'lift' ? '↑' : '–'}
            </span>
          ))}
        </div>
        <svg viewBox="0 0 280 145" aria-hidden>
          <path d="M 14 119 H 266" stroke="currentColor" opacity=".42" />
          <ellipse
            cx="140"
            cy="119"
            rx={13 + fraction * 5}
            ry="6"
            fill="none"
            stroke="currentColor"
          />
          <circle cx={x} cy={y} r="20" opacity=".2" fill="currentColor" />
          <circle cx={x} cy={y} r="11" fill="currentColor" />
        </svg>
        <strong>{elapsed >= beat.at ? 'Done' : beat.label}</strong>
        <span>Meet the dot at the line</span>
      </button>
    </section>
  );
}

export default function Cue({
  study,
  initial,
  proceed,
}: {
  study: Study;
  initial?: Reading;
  proceed: (r?: Reading) => void;
}) {
  const keyboard = useMidiState();
  const [pace, change] = useState<Pace>(initial?.pace ?? 'steady');
  const [run, start] = useState<Pattern>();
  const [variation, vary] = useState(0);
  const [result, save] = useState<Reading | undefined>(initial);
  const [error, warn] = useState('');
  const feedback = result && assessment(result);
  if (run)
    return (
      <Stage
        run={run}
        variation={variation}
        finish={(r) => {
          save(r);
          start(undefined);
          vary((v) => v + 1);
        }}
        stop={(why) => {
          start(undefined);
          warn(why ?? '');
        }}
      />
    );
  return (
    <section className="mu-panel en-cue">
      <span className="mu-label">Silent cue drill · About 10 seconds</span>
      {result && feedback ? (
        <div className="mu-stack">
          <h2>
            {feedback.hits} of {result.offsets.length} cues together
          </h2>
          <div className="en-results">
            {result.offsets.map((n, i) => (
              <div key={i} data-good={n !== null && Math.abs(n) <= result.window}>
                <small>
                  {result.kind === 'cut' && i % 2 ? 'Release' : 'Entry'} {i + 1}
                </small>
                <b>
                  {n === null
                    ? 'Missed'
                    : n === 0
                      ? 'Together'
                      : Math.abs(n) + ' ms ' + (n < 0 ? 'early' : 'late')}
                </b>
              </div>
            ))}
          </div>
          <p>{feedback.tip}</p>
          <small>
            {result.extra ? result.extra + ' extra responses · ' : ''}
            {result.input === 'midi'
              ? 'MIDI'
              : result.input === 'space'
                ? 'Space bar'
                : 'Touch pad'}{' '}
            · Within {result.window} ms of the visual cue. This only checks coordination.
          </small>
        </div>
      ) : (
        <>
          <h2>Watch the landing</h2>
          <p>{instructions[study.drill]}</p>
          <div className="en-key">
            <b>● Press on gold</b>
            {study.drill === 'cut' && <b>↑ Lift on mint</b>}
            <span>– Wait on grey</span>
          </div>
          <p>
            Use Space, tap the pad, or play one MIDI key. Time your move for the instant
            the dot meets the line.
          </p>
        </>
      )}
      <div className="mu-row">
        {(Object.keys(paces) as Pace[]).map((p) => (
          <button key={p} aria-pressed={p === pace} onClick={() => change(p)}>
            {p} · {paces[p]}
          </button>
        ))}
      </div>
      <div className="mu-row">
        {result && (
          <button className="primary" onClick={() => proceed(result)}>
            Take it to the piano →
          </button>
        )}
        <button
          className={result ? '' : 'primary'}
          onClick={() => {
            warn('');
            start(pattern(study.drill, pace, variation));
          }}
        >
          {result ? 'Try again' : 'Start cue drill'}
        </button>
        {!result && (
          <button className="text-link" onClick={() => proceed()}>
            Go straight to the score →
          </button>
        )}
      </div>
      {!keyboard.connectedInput && !result && (
        <details>
          <summary>Use a MIDI keyboard</summary>
          <ConnectButton />
        </details>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
