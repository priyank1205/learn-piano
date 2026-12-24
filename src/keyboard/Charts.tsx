import { beatMs, windowMs, type Tap } from './measure.ts';

const say = (ms: number) => {
  const n = Math.round(Math.abs(ms));
  return n < 3 ? 'on the click' : n + ' ms ' + (ms > 0 ? 'late' : 'early');
};

const W = 600;
/** Where every tap fell around the click. `shift` slides them to where they
 * count once the delay is taken off. */
export function Spread({ taps, shift }: { taps: readonly Tap[]; shift: number }) {
  const far = Math.max(windowMs + 30, ...taps.map((t) => Math.abs(t.ms) + 25));
  const x = (ms: number) => W / 2 + (ms / far) * (W / 2);
  const size = 14;
  // Stack taps that would cover each other.
  const rows = new Map<number, number>();
  const base = 92;
  return (
    <figure className="check-chart">
      <svg
        viewBox={`0 0 ${W} 128`}
        role="img"
        aria-label={
          'Your taps around the click: ' + taps.map((t) => say(t.ms)).join(', ') + '.'
        }
      >
        <rect
          className="check-window"
          x={x(-windowMs)}
          y={0}
          width={x(windowMs) - x(-windowMs)}
          height={base + 12}
          rx={8}
        />
        <text className="check-band" x={x(-windowMs) + 12} y={22}>
          On time
        </text>
        <line className="check-click" x1={x(0)} x2={x(0)} y1={0} y2={base + 12} />
        <g className="check-dots" style={{ '--slide': x(0) - x(shift) + 'px' } as object}>
          {taps.map((t) => {
            const column = Math.round(x(t.ms) / size);
            const row = rows.get(column) ?? 0;
            rows.set(column, row + 1);
            return (
              <circle key={t.beat} cx={column * size} cy={base - row * size} r={6}>
                <title>{'Tap ' + (t.beat + 1) + ' · ' + say(t.ms)}</title>
              </circle>
            );
          })}
        </g>
        <text x={x(-far)} y={124}>
          Early
        </text>
        <text x={x(0)} y={124} textAnchor="middle">
          The click
        </text>
        <text x={x(far)} y={124} textAnchor="end">
          Late
        </text>
      </svg>
    </figure>
  );
}

/** The taps in order, each beside the click it belongs to. */
export function Line({ taps, late, beats }: { taps: Tap[]; late?: Tap; beats: number }) {
  const slot = W / beats;
  const x = (t: Tap) => slot * (t.beat + 0.35) + (t.ms / beatMs) * slot;
  return (
    <figure className="check-chart">
      <svg
        viewBox={`0 0 ${W} 96`}
        role="img"
        aria-label={taps.map((t) => 'Tap ' + (t.beat + 1) + ' ' + say(t.ms)).join(', ')}
      >
        {Array.from({ length: beats }, (_, i) => (
          <g key={i}>
            <line
              className="check-tick"
              x1={slot * (i + 0.35)}
              x2={slot * (i + 0.35)}
              y1={28}
              y2={64}
            />
            <text x={slot * (i + 0.35)} y={88} textAnchor="middle">
              {i + 1}
            </text>
          </g>
        ))}
        {taps.map((t) => (
          <circle
            key={t.beat}
            cx={x(t)}
            cy={46}
            r={8}
            className={t === late ? 'check-late' : undefined}
          >
            <title>{'Tap ' + (t.beat + 1) + ' · ' + say(t.ms)}</title>
          </circle>
        ))}
        {late && (
          <text
            className="check-label"
            x={Math.max(48, Math.min(W - 48, x(late)))}
            y={18}
            textAnchor="middle"
          >
            {Math.round(late.ms)} ms late
          </text>
        )}
      </svg>
    </figure>
  );
}
