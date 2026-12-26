import { limits, sizeOf } from './keyboard/range.ts';
import { useProgressStore } from './store/index.ts';
import { usePreview, defaultBindings, type Bindings } from './usePreview.ts';
import { useAudioSession } from './audio/index.ts';
import { useHeldNotes } from './midi.ts';
import { detectChordNames, noteNameOf } from './theory.ts';
import './piano.css';

// The usual view follows the 61-key keyboard. Written scores can request
// a wider range explicitly when previewing their original octaves.
const keys = Array.from({ length: 88 }, (_, i) => {
  const pitch = 21 + i;
  const name = noteNameOf(pitch);
  return { pitch, name, black: name.includes('#') };
});

export default function Piano({ sharps }: { sharps: boolean }) {
  const midi = useHeldNotes();
  const sound = useAudioSession();
  const { pitches, last, press, release } = usePreview();
  const held = [...new Set([...pitches, ...midi])];
  const notes = (held.length ? held : [...last]).sort((a, b) => a - b);
  const released = !held.length && last.length > 0;
  const names = detectChordNames(notes, { sharps });
  const readable = notes.map((n) => noteNameOf(n, { sharps })).join('   ');
  const idle = notes.length === 0;
  const headline =
    names[0] ??
    (idle ? 'Play a note' : notes.length <= 2 ? readable : notes.length + ' notes');

  return (
    <section className="piano-panel">
      <div className="live-display" aria-live="polite">
        <div className={idle ? 'waiting-title' : 'sounding-title'}>{headline}</div>
        <div className="live-detail">
          {sound.status === 'error' ? (
            sound.error
          ) : sound.status === 'starting' ? (
            'Preparing piano sound…'
          ) : idle ? (
            <>
              Tap the piano or use <kbd>A</kbd> through <kbd>K</kbd> for the white keys.
            </>
          ) : released ? (
            'Last played · ' + readable
          ) : notes.length > 2 ? (
            readable
          ) : (
            'Hold three notes to identify a chord.'
          )}
          {names.length > 1 && ' · Also ' + names.slice(1, 4).join(', ')}
        </div>
      </div>
      <Keybed held={held} press={press} release={release} sharps={sharps} />
    </section>
  );
}

export function Keybed({
  held,
  press,
  release,
  sharps = true,
  interactive = true,
  guide = [],
  reference,
  showBindings = true,
  bindings = defaultBindings,
  range,
}: {
  held: number[];
  press: (source: string, pitch: number) => void;
  release: (source: string) => void;
  sharps?: boolean;
  interactive?: boolean;
  guide?: number[];
  reference?: number;
  showBindings?: boolean;
  bindings?: Bindings;
  range?: [number, number];
}) {
  const equipment = useProgressStore().settings;
  const [low, high] = range ?? limits[sizeOf(equipment)];
  return (
    <div className="piano-keys" role="group" aria-label="Piano">
      {keys
        .filter(({ pitch }) => pitch >= low && pitch <= high)
        .map(({ pitch, name, black }) => (
          <div
            key={pitch}
            className={'key-slot ' + (black ? 'black' : 'white')}
            data-octave={name.at(-1)}
          >
            <button
              aria-label={noteNameOf(pitch, { sharps })}
              title={noteNameOf(pitch, { sharps })}
              data-down={held.includes(pitch)}
              data-guide={guide.includes(pitch)}
              data-reference={pitch === reference || undefined}
              aria-description={pitch === reference ? 'Starting note' : undefined}
              disabled={!interactive}
              tabIndex={
                pitch === (range && (range[0] > 60 || range[1] < 60) ? range[0] : 60)
                  ? 0
                  : -1
              }
              aria-keyshortcuts={interactive ? bindings[pitch] : undefined}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                press('pointer' + e.pointerId, pitch);
              }}
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const button = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.closest('[data-pitch]');
                const source = 'pointer' + e.pointerId;
                if (button) press(source, Number(button.getAttribute('data-pitch')));
                else release(source);
              }}
              onLostPointerCapture={(e) => release('pointer' + e.pointerId)}
              data-pitch={pitch}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  press('focused', pitch);
                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  const adjacent = pitch + (e.key === 'ArrowLeft' ? -1 : 1);
                  e.currentTarget
                    .closest('.piano-keys')
                    ?.querySelector<HTMLButtonElement>(`[data-pitch="${adjacent}"]`)
                    ?.focus();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === 'Enter' || e.key === ' ') release('focused');
              }}
              onBlur={() => release('focused')}
              onClick={(e) => {
                if (e.detail === 0) {
                  press('assist', pitch);
                  release('assist');
                }
              }}
            >
              {range && !black ? (
                <>
                  <span className="key-name">{name}</span>
                  {interactive && showBindings && (
                    <span className="key-binding">{bindings[pitch]}</span>
                  )}
                </>
              ) : (
                ((interactive && showBindings ? bindings[pitch] : undefined) ??
                (name.startsWith('C') && !black ? name : ''))
              )}
            </button>
          </div>
        ))}
    </div>
  );
}
