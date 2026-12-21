import { useSyncExternalStore } from 'react';
import { noteNameOf } from '../theory.ts';
import { piece } from './catalog.ts';
import { barOf, type Step } from './score.ts';
import type { SongFlow } from './flow.ts';

function watchWidth(update: () => void) {
  const query = window.matchMedia('(max-width: 600px)');
  query.addEventListener('change', update);
  return () => query.removeEventListener('change', update);
}
const narrow = () => window.matchMedia('(max-width: 600px)').matches;

/** Keep eighth notes legible on a phone by following one bar at a time.
 * Bass only needs a fresh attack when its own label appears. */
export function ScoreStrip({
  steps,
  current,
  beat,
}: {
  steps: Step[];
  current: Step;
  beat?: number;
}) {
  const mobile = useSyncExternalStore(watchWidth, narrow);
  const unit = steps.some((s) => !Number.isInteger(s.duration) || !Number.isInteger(s.at))
    ? 2
    : 1;
  const { meter } = piece(current.song);
  const bar = barOf(current);
  const single =
    mobile && unit === 2 && steps.length > 2 && barOf(steps[0]!) !== barOf(steps.at(-1)!);
  const visible = single ? steps.filter((s) => barOf(s) === bar) : steps;
  const start = visible[0]!.at;
  const length = visible.at(-1)!.at + visible.at(-1)!.duration - start;
  const columns = { gridTemplateColumns: 'repeat(' + length * unit + ',minmax(0,1fr))' };
  return (
    <div className="song-strip" data-unit={unit}>
      {single && <span className="bar-count">Bar {bar - barOf(steps[0]!) + 1} of 2</span>}
      {(['right', 'left'] as const).map(
        (hand) =>
          steps.some((s) => s[hand]) && (
            <div className={'song-lane ' + hand} key={hand}>
              <span>{hand === 'right' ? 'R' : 'L'}</span>
              <div style={columns}>
                {visible.map((s) => {
                  const pitch = s[hand];
                  if (!pitch) return null;
                  const span =
                    hand === 'left'
                      ? Math.min(s.leftDuration!, start + length - s.at)
                      : s.duration;
                  const active = s.at === current.at;
                  const pressed =
                    !active && current.at > s.at && current.at < s.at + span;
                  return (
                    <div
                      key={s.at}
                      style={{
                        gridColumn: (s.at - start) * unit + 1 + ' / span ' + span * unit,
                      }}
                      data-state={
                        active
                          ? 'now'
                          : pressed
                            ? 'hold'
                            : s.at < current.at
                              ? 'past'
                              : 'future'
                      }
                    >
                      {noteNameOf(pitch)}
                      {span > 1 && <small>{pressed ? 'hold' : span + ' beats'}</small>}
                    </div>
                  );
                })}
              </div>
            </div>
          )
      )}
      <div className="song-lane counts">
        <span />
        <div style={columns}>
          {Array.from({ length: length * unit }, (_, i) => (
            <span key={i} data-lit={beat === i / unit + start}>
              {(i / unit + start) % 1 ? '&' : ((i / unit + start + meter) % meter) + 1}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
export function Tempo({ flow, adjust }: { flow: SongFlow; adjust: (n: number) => void }) {
  return (
    <div className="song-tempo">
      <button
        aria-label="Slower"
        disabled={flow.bpm <= 36 || !!flow.clock}
        onClick={() => adjust(-6)}
      >
        −
      </button>
      <span>{flow.bpm} bpm</span>
      <button
        aria-label="Faster"
        disabled={flow.bpm >= 84 || !!flow.clock}
        onClick={() => adjust(6)}
      >
        +
      </button>
    </div>
  );
}
