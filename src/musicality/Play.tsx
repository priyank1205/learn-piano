import {
  useState,
  useEffect,
  useRef,
  useReducer,
  useEffectEvent,
  useMemo,
  type CSSProperties,
} from 'react';
import { audio, session } from '../audio/index.ts';
import { midi, useMidiState, type NormalizedEvent } from '../midi.ts';
import { Rehearsal, type Take } from '../daily/music.ts';
import { keyboardFor } from '../curriculum/check.ts';
import { names } from '../curriculum/patterns.ts';
import Instrument, { type KeyInput } from '../first/Instrument.tsx';
import type { Lesson } from './course.ts';
import { short } from './music.ts';
import '../first/first.css';
import '../curriculum/studio.css';

export type Played = { take: Take; targets: number[]; raw: NormalizedEvent[] };
export default function Play({
  l,
  values,
  screen,
  done,
  exit,
}: {
  l: Lesson;
  values: number[];
  screen: boolean;
  done: (p: Played) => void;
  exit: () => void;
}) {
  const [hand] = useState(() => new Rehearsal());
  const [paused, pause] = useState(false);
  const [wrong, miss] = useState<number>();
  const [hide, hints] = useState(false);
  const raw = useRef<NormalizedEvent[]>([]);
  const closed = useRef(false);
  const [, draw] = useReducer((x) => x + 1, 0);
  const device = useMidiState();
  const board = useMemo(() => keyboardFor(l.music), [l]);
  const steps = l.music.steps;
  const cursor = Math.min(hand.cursor, steps.length - 1);
  const step = steps[cursor]!;
  const need = step.keys.filter((k) => !hand.selected.includes(k));
  const ringing = hand.cursor === steps.length;
  function finish() {
    if (closed.current) return;
    closed.current = true;
    hand.releaseAll(performance.now());
    done({ take: hand.take(), targets: hand.targets, raw: raw.current });
  }
  const end = useEffectEvent(finish);
  useEffect(() => {
    if (!ringing) return;
    const t = window.setTimeout(() => end(), 3800);
    return () => window.clearTimeout(t);
  }, [ringing]);
  function suspend() {
    if (ringing) {
      finish();
      return;
    }
    hand.suspend(performance.now());
    session.panic();
    pause(true);
  }
  const freeze = useEffectEvent(suspend);
  useEffect(() => {
    const prev = audio.mode;
    session.setMode('dry');
    const off = screen ? undefined : midi.onDisconnect(() => freeze());
    function blur() {
      if (document.hidden) freeze();
    }
    function esc(e: KeyboardEvent) {
      if (e.key === 'Escape') freeze();
    }
    document.addEventListener('visibilitychange', blur);
    window.addEventListener('keydown', esc);
    return () => {
      off?.();
      session.panic();
      session.setMode(prev);
      document.removeEventListener('visibilitychange', blur);
      window.removeEventListener('keydown', esc);
    };
  }, [screen]);
  function input(k: KeyInput) {
    if (paused || closed.current) return;
    if (k.event) raw.current.push(k.event);
    if (hand.cursor === steps.length) {
      if (!k.down) hand.release(k.pitch, k.ts);
      if (!hand.held.size) finish();
      return;
    }
    const target = steps[hand.cursor]!;
    if (k.down) miss(target.keys.includes(k.pitch) ? undefined : k.pitch);
    if (hand.play(k, target, screen, !hide, true)) {
      miss(undefined);
      if (hand.cursor === steps.length && !hand.held.size) {
        finish();
        return;
      }
    }
    draw();
  }
  if (paused)
    return (
      <div className="mu-panel">
        <h2>Take a breath</h2>
        {!screen && !device.connectedInput && <p>Reconnect your keyboard to continue.</p>}
        <div className="mu-row">
          <button
            className="primary"
            onClick={() => {
              hand.resume(performance.now());
              pause(false);
            }}
            disabled={!screen && !device.connectedInput}
          >
            Resume
          </button>
          <button onClick={exit}>Back to shaping</button>
        </div>
      </div>
    );
  return (
    <div className="study mu-playing">
      <div className="mu-row mu-between">
        <small>
          {screen ? 'On-screen piano' : 'MIDI'} · {cursor + 1} of {steps.length}
        </small>
        <button className="quiet" onClick={suspend}>
          Pause
        </button>
      </div>
      <div className="mu-block">
        <span className="mu-label">{ringing ? 'Finish' : short(l, values[cursor]!)}</span>
        <h2>{ringing ? 'Release' : names(step.keys, l.music)}</h2>
        <p role="status">
          {ringing
            ? 'Lift the keys to hear your take.'
            : wrong !== undefined
              ? 'You played ' +
                names([wrong]) +
                '. Try ' +
                names(need.length ? need : step.keys, l.music) +
                '.'
              : step.keys.length > 1
                ? screen
                  ? 'Tap the keys one at a time or together.'
                  : 'Play the notes together.'
                : l.skill === 'Phrasing'
                  ? 'Play at your pace. Notice the spaces between notes.'
                  : 'Follow the notes. Hear your sound choices on replay.'}
        </p>
      </div>
      <div className="mu-sequence">
        {steps.map((s, i) => (
          <span key={i} aria-current={cursor === i ? 'step' : undefined}>
            {names(s.keys, l.music)}
            <small>{short(l, values[i]!)}</small>
          </span>
        ))}
      </div>
      <div style={{ '--whites': board.whites } as CSSProperties}>
        <Instrument
          preview={screen}
          onKey={input}
          range={board.range}
          bindings={board.bindings}
          guide={hide || ringing ? [] : need}
          selected={hand.selected}
          sharps={!l.music.flat}
          caption={screen ? 'Tap or type' : 'Listening for keys'}
        >
          {hide ? 'Lights off' : 'Follow the lights'}
        </Instrument>
      </div>
      <div className="mu-row">
        <button onClick={() => hints(!hide)}>{hide ? 'Show' : 'Hide'} lights</button>
        <button onClick={exit}>Back to shaping</button>
      </div>
    </div>
  );
}
