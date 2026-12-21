import {
  useEffect,
  useEffectEvent,
  useReducer,
  useRef,
  useState,
  useMemo,
  type CSSProperties,
} from 'react';
import { session, audio, useAudioTick } from '../audio/index.ts';
import { midi, useMidiState, type NormalizedEvent } from '../midi.ts';
import { Rehearsal } from '../daily/music.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { timedScore } from '../song/course/music.ts';
import { store } from '../store/index.ts';
import { keyboardRange } from '../curriculum/check.ts';
import Instrument, { type KeyInput } from '../first/Instrument.tsx';
import { name } from '../song/skills/bar.ts';
import type { Kind, Loop } from './plan.ts';
import Icon from '../Icon.tsx';
import { useLessonPause } from '../daily/lesson.ts';

export type Result = {
  clean: boolean;
  assisted: boolean;
  events: NormalizedEvent[];
  origin: number;
  ms: number;
  trouble?: number;
  hits: number;
};
export default function Round({
  loop,
  bpm,
  kind,
  timed,
  preview,
  song,
  finish,
  leave,
}: {
  loop: Loop;
  bpm: number;
  kind: Kind;
  timed: boolean;
  preview: boolean;
  song: import('../song/catalog.ts').SongId;
  finish: (result: Result) => void;
  leave: (reason?: string) => void;
}) {
  const [hand] = useState(() => new Rehearsal());
  const [help, hint] = useState(false);
  const [, redraw] = useReducer((v) => v + 1, 0);
  const [paused, pause] = useState(false);
  const [start, set] = useState<number>();
  const events = useRef<NormalizedEvent[]>([]);
  const ended = useRef(false);
  const device = useMidiState();
  const { steps, meter, beats } = loop;
  const now = useAudioTick(timed, 40);
  const beat = start === undefined ? -meter : ((now - start) * bpm) / 60000;
  const i = timed
    ? Math.max(
        0,
        steps.findLastIndex((c) => c.at <= beat)
      )
    : Math.min(hand.cursor, steps.length - 1);
  const current = steps[i]!;
  const ringing = !timed && hand.cursor === steps.length;
  const shown = kind === 'repair' || help;
  const waiting = timed && beat < 0;
  const board = useMemo(() => {
    let keys = steps.flatMap((c) => c.keys);
    if (Math.max(...keys) - Math.min(...keys) > 26)
      keys = steps.filter((c) => c.bar === current.bar).flatMap((c) => c.keys);
    return keyboardRange(Math.min(...keys), Math.max(...keys));
  }, [current.bar, steps]);
  useLessonPause(paused);
  function stop() {
    session.stopPulse();
    session.panic();
  }
  function close() {
    if (ended.current) return;
    ended.current = true;
    stop();
    const raw = events.current;
    const origin = start ?? raw[0]?.ts ?? performance.now();
    hand.releaseAll(performance.now());
    const take = hand.take();
    const grade =
      start !== undefined
        ? gradeSequence(
            raw,
            timedScore(song, loop, bpm, start, store.settings.splitPoint)
          )
        : undefined;
    if (grade && !raw.some((e) => e.type === 'on' && e.ts >= origin - 160))
      return leave('No notes heard. Try again when ready.');
    const misses = grade?.perEvent.filter((e) => e.status !== 'on-time');
    const clean = grade ? grade.correct && !misses?.length : !hand.corrections;
    const trouble = clean
      ? undefined
      : grade
        ? Math.max(0, misses?.find((e) => e.index >= 0)?.index ?? 0)
        : hand.lastMiss;
    finish({
      clean,
      assisted: help || kind === 'repair',
      events: raw,
      origin,
      ms: timed
        ? (beats * 60000) / bpm
        : Math.max(
            0,
            Math.round(1000 * (take.notes.at(-1)?.duration ?? 0) + take.spanMs)
          ),
      trouble,
      hits: grade
        ? grade.perEvent.filter((e) => e.status === 'on-time').length
        : hand.cursor,
    });
  }
  const done = useEffectEvent(close);
  function interrupt() {
    if (ended.current) return;
    if (ringing) return close();
    stop();
    if (timed) return leave('Click stopped. Start a fresh turn when ready.');
    hand.suspend(performance.now());
    pause(true);
  }
  const suspend = useEffectEvent(interrupt);
  const clockError = useEffectEvent(() =>
    leave('Couldn’t start the click. Try your own pace.')
  );
  useEffect(() => {
    const prev = audio.mode;
    session.setMode('dry');
    const off = preview ? undefined : midi.onDisconnect(() => suspend());
    const hide = () => {
      if (document.hidden) suspend();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.repeat) suspend();
    };
    document.addEventListener('visibilitychange', hide);
    document.addEventListener('keydown', esc);
    const frame = timed
      ? requestAnimationFrame(() => {
          const pulse = session.startPulse({
            bpm,
            beats,
            beatsPerBar: meter,
            countInBeats: meter,
          });
          if (pulse) set(pulse.gridStartMs);
          else clockError();
        })
      : undefined;
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      off?.();
      stop();
      session.setMode(prev);
      document.removeEventListener('visibilitychange', hide);
      document.removeEventListener('keydown', esc);
    };
  }, [preview, timed, bpm, beats, meter]);
  useEffect(() => {
    if (start === undefined && !ringing) return;
    const timer = window.setTimeout(
      () => done(),
      start === undefined
        ? 2600
        : Math.max(0, start + (beats * 60000) / bpm - performance.now())
    );
    return () => window.clearTimeout(timer);
  }, [ringing, start, bpm, beats]);
  function play(key: KeyInput) {
    if (ended.current || paused) return;
    if (key.event) events.current.push(key.event);
    if (timed) return;
    if (hand.cursor === steps.length) {
      if (!key.down) hand.release(key.pitch, key.ts);
    } else {
      const cue = steps[hand.cursor]!;
      hand.play(key, cue, preview, shown, true, cue.held);
    }
    if (hand.cursor === steps.length && !hand.held.size) return close();
    redraw();
  }
  if (paused)
    return (
      <section className="pf-panel pf-centre">
        <h2>Take a breath</h2>
        <div className="pf-row pf-centre">
          <button onClick={() => leave()}>Leave turn</button>
          <button
            disabled={!preview && !device.connectedInput}
            className="primary"
            onClick={() => {
              hand.resume(performance.now());
              pause(false);
            }}
          >
            {!preview && !device.connectedInput ? 'Reconnect MIDI' : 'Resume'}
          </button>
        </div>
      </section>
    );
  return (
    <>
      <div className="pf-row pf-between">
        <button onClick={() => leave()}>
          <Icon name="previous" size={16} /> Back
        </button>
        <small>{preview ? 'Preview · Unsaved' : timed ? bpm + ' bpm' : 'Own pace'}</small>
        <button disabled={ringing} onClick={interrupt}>
          {timed ? 'Stop' : 'Pause'}
        </button>
      </div>
      <section className="pf-panel pf-centre train-turn">
        <small className="pf-label">
          Bar {current.bar} · {i + 1} of {steps.length}
        </small>
        <h2>
          {ringing
            ? 'Let it ring'
            : waiting
              ? 'Count in · ' + Math.ceil(-beat)
              : shown
                ? current.keys.map((p) => name(p)).join(' + ')
                : kind === 'recover'
                  ? 'Start here'
                  : 'From memory'}
        </h2>
        <p role="status">
          {ringing
            ? 'Release the final keys.'
            : timed
              ? 'Stay with the click, even after a slip.'
              : !shown
                ? hand.corrections
                  ? 'Try again or reveal a hint.'
                  : 'Picture the next keys. Take your time.'
                : preview && current.keys.length > 1
                  ? 'Tap each note of the chord.'
                  : 'Play the highlighted notes.'}
        </p>
        <progress
          aria-label="Turn progress"
          value={ringing ? steps.length : i}
          max={steps.length}
        />
      </section>
      <div className="read-board" style={{ '--whites': board.whites } as CSSProperties}>
        <Instrument
          preview={preview}
          onKey={play}
          guide={
            shown && !waiting && !ringing
              ? current.keys.filter((k) => !hand.selected.includes(k))
              : []
          }
          selected={hand.selected}
          range={board.range}
          bindings={board.bindings}
          caption={preview ? 'On-screen piano' : 'MIDI keyboard'}
        />
      </div>
      {!shown && !ringing && (
        <div className="pf-row pf-centre">
          <button onClick={() => hint(true)}>Show a hint</button>
          <small>Hints count as practice.</small>
        </div>
      )}
    </>
  );
}
