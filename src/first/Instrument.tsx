import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { Keybed } from '../Piano.tsx';
import { usePreview, type Bindings } from '../usePreview.ts';
import { midi, useHeldNotes, type NormalizedEvent } from '../midi.ts';
import { noteNameOf, detectChordNames } from '../theory.ts';
import Icon from '../Icon.tsx';

export interface KeyInput {
  pitch: number;
  down: boolean;
  ts: number;
  event?: NormalizedEvent;
}

export default function Instrument({
  preview,
  onKey,
  guide = [],
  selected = [],
  sharps,
  caption,
  reference,
  showBindings,
  bindings,
  range,
  children,
}: {
  preview: boolean;
  onKey: (input: KeyInput) => void;
  guide?: number[];
  reference?: number;
  showBindings?: boolean;
  selected?: number[];
  sharps?: boolean;
  caption?: ReactNode;
  bindings?: Bindings;
  range?: [number, number];
  children?: ReactNode;
}) {
  const physical = useHeldNotes();
  const { pitches, press, release } = usePreview(
    (pitch, down) => onKey({ pitch, down, ts: performance.now() }),
    preview,
    bindings
  );
  const receive = useEffectEvent((event: NormalizedEvent) => {
    if (event.type !== 'cc')
      onKey({ event, pitch: event.pitch, down: event.type === 'on', ts: event.ts });
  });
  useEffect(() => {
    if (!preview) return midi.subscribe((event) => receive(event));
  }, [preview]);
  const held = preview ? [...new Set([...pitches, ...selected])] : physical;
  const name = held.length >= 3 ? detectChordNames(held)[0] : null;
  return (
    <section className="first-board">
      <div className="board-label">
        <span>
          <Icon name={preview ? 'piano' : 'waveform'} size={17} />
          {caption ?? (preview ? 'On-screen preview' : 'Listening')}
        </span>
        <span className="board-notes">
          {children ??
            (held.length
              ? [name, ...held.map((n) => noteNameOf(n))].filter(Boolean).join('  ·  ')
              : preview
                ? 'Tap a key or type A to K'
                : 'MIDI connected')}
        </span>
      </div>
      <Keybed
        held={held}
        sharps={sharps}
        press={press}
        release={release}
        guide={guide}
        reference={reference}
        showBindings={showBindings}
        interactive={preview}
        bindings={bindings}
        range={range}
      />
    </section>
  );
}
