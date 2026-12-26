import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { keyboardRange } from '../curriculum/check.ts';
import Instrument from '../first/Instrument.tsx';
import { tempo, type Passage } from './music.ts';
import type { Mode } from './player.ts';
import type { Player } from './usePlayer.ts';
import '../first/first.css';
import '../reading/reading.css';

type Props = {
  p: Passage;
  player: Player;
  mode: Mode;
  disabled: boolean;
  reveal?: boolean;
  creative?: boolean;
};

const labels: Record<Mode, string> = {
  short: 'Record A',
  sing: 'Record B',
  echo: 'Record the new line',
  sketch: 'Record a sketch',
  live: 'Record live · ' + tempo + ' bpm',
};

// Use the same window for every phrase in this key and voice, so even the
// edges and typing shortcuts give no clues about the hidden pitches.
function Keyboard({
  player,
  guide,
  cue,
}: {
  player: Player;
  guide?: number;
  cue: string;
}) {
  const line = player.run!.line!;
  const { p } = line;
  const [shift, move] = useState(0);
  // A top-line adaptation can pass to an inner voice or jump an octave.
  const wide = line.mode === 'echo' && p.voice === 2;
  const base = p.tonic + (wide ? -3 : -18 + 6 * p.voice);
  const span = wide ? 28 : 24;
  const low = Math.max(36, Math.min(96 - span, base + shift));
  const board = useMemo(() => keyboardRange(low, low + span), [low, span]);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div
      ref={panel}
      className="read-board"
      style={{ '--whites': board.whites } as CSSProperties}
    >
      <Instrument
        preview={!line.port}
        caption={line.port ? 'Recording · MIDI' : 'Screen piano'}
        onKey={player.play}
        range={board.range}
        bindings={board.bindings}
        showBindings={!line.port}
        guide={guide === undefined ? [] : [guide]}
      >
        <span role="status">{cue}</span>
      </Instrument>
      {!line.port && (
        <div className="ms-bar">
          <button
            type="button"
            className="ms-link"
            disabled={low === 36}
            onClick={() => move(shift - 12)}
          >
            ← Lower keys
          </button>
          <button
            type="button"
            className="ms-link"
            disabled={low + span === 96}
            onClick={() => move(shift + 12)}
          >
            Higher keys →
          </button>
        </div>
      )}
    </div>
  );
}

export default function PerformanceInput({
  p,
  player,
  mode,
  disabled,
  reveal,
  creative,
}: Props) {
  const { input, busy, run, beat } = player;
  const line = run?.line;
  if (!line) {
    const locked = disabled || busy || !!run;
    return (
      <>
        <div className="ms-actions">
          <button
            type="button"
            className="primary"
            disabled={locked}
            onClick={() => void player.listen(p, mode)}
          >
            {labels[mode]}
          </button>
          <small>{input ? 'MIDI · ' + input.name : 'Screen piano · Practice only'}</small>
          {!input && (
            <button
              type="button"
              className="ms-link"
              disabled={locked}
              onClick={() => void player.prepare(false)}
            >
              Connect MIDI
            </button>
          )}
        </div>
        {mode === 'live' && (
          <small>
            Wait for four clicks. Play one clear note at each change, with fills in
            between.
          </small>
        )}
      </>
    );
  }
  // Connecting a keyboard during a screen sketch only affects the next take.
  const live = line.mode === 'live';
  const free = creative || live || line.mode === 'sketch';
  const hidden = line.mode === 'echo' && !reveal;
  const uneven = p.beats.some((beats) => beats !== 1);
  const index = live ? p.starts.findLastIndex((at) => beat >= at) : line.count;
  const cue =
    index < 0
      ? 'Count in · ' + Math.min(4, Math.ceil(-beat))
      : index >= p.target.length
        ? 'Release the last key'
        : free
          ? 'Play over ' + p.chords[index]
          : hidden
            ? 'Find note ' + (index + 1)
            : 'Play ' + p.names[index];
  return (
    <>
      <div className="ms-slots" aria-label="Changes">
        {p.chords.map((chord, i) => (
          <span
            key={i}
            aria-current={i === index ? 'step' : undefined}
            data-past={i < index}
          >
            {free ? chord : hidden ? i + 1 : p.names[i]}
            {uneven && (
              <small>
                {p.beats[i]} {p.beats[i] === 1 ? 'beat' : 'beats'}
              </small>
            )}
          </span>
        ))}
      </div>
      <Keyboard
        player={player}
        guide={free || hidden ? undefined : p.target[index]}
        cue={cue}
      />
      <div className="ms-actions">
        <button type="button" onClick={player.halt}>
          Cancel take
        </button>
        <small>
          {live
            ? 'Finish on the last change. Recording stops with the backing.'
            : 'One key per change. Release the last key to finish.'}
        </small>
      </div>
    </>
  );
}
