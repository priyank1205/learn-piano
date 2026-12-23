import { useMemo, useState, type CSSProperties } from 'react';
import { useDailyLesson } from '../daily/lesson.ts';
import Instrument, { type KeyInput } from '../first/Instrument.tsx';
import Icon from '../Icon.tsx';
import { keyboardRange } from '../curriculum/check.ts';
import { useMidiState } from '../midi.ts';

export default function Keyboard({
  preview,
  play,
  range,
  connect,
  guide,
  selected,
  sharps,
  disabled,
  caption,
  reference,
  noteLabelsOnly = false,
  fixed = false,
}: {
  preview: boolean;
  play: (input: KeyInput) => void;
  range: [number, number];
  connect: () => void;
  guide?: number[];
  reference?: number;
  noteLabelsOnly?: boolean;
  selected?: number[];
  sharps?: boolean;
  disabled: boolean;
  caption?: string;
  /** The input was chosen before this screen opened. */
  fixed?: boolean;
}) {
  const daily = useDailyLesson();
  const [shortcuts, show] = useState(!noteLabelsOnly);
  const [lo, hi] = range;
  const board = useMemo(() => keyboardRange(lo, hi), [lo, hi]);
  const device = useMidiState();
  return (
    <div className="read-board" style={{ '--whites': board.whites } as CSSProperties}>
      <Instrument
        preview={preview}
        onKey={play}
        selected={selected}
        sharps={sharps}
        guide={guide}
        reference={reference}
        showBindings={shortcuts}
        range={board.range}
        bindings={board.bindings}
        caption={caption ?? (preview ? 'Screen · Unsaved' : 'MIDI · Connected')}
      >
        {preview && noteLabelsOnly && (
          <button
            aria-pressed={shortcuts}
            className="keyboard-label-toggle"
            onClick={() => show(!shortcuts)}
          >
            Typing keys
          </button>
        )}
        {!daily && !fixed && (
          <button disabled={disabled} onClick={connect}>
            {preview
              ? device.connectedInput
                ? 'Use MIDI'
                : 'Connect MIDI'
              : 'Play on screen'}{' '}
            <Icon name={preview ? 'cable' : 'piano'} size={15} />
          </button>
        )}
      </Instrument>
    </div>
  );
}
