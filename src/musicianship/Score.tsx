import { pretty } from '../theory/music.ts';
import { parts } from './course.ts';
import type { Passage } from './music.ts';

// Relative heights make contrary motion and common tones easy to see. Keep
// pitches out of the DOM until the listener has tried the hidden line.
export function Score({
  p,
  hidden = false,
  labels = true,
  active = -1,
}: {
  p: Passage;
  hidden?: boolean;
  labels?: boolean;
  active?: number;
}) {
  const width = 600,
    height = 142;
  const all = p.voices.flat();
  const low = Math.min(...all),
    high = Math.max(...all);
  const x = (i: number) => 32 + ((width - 64) * p.starts[i]!) / p.starts.at(-1)!;
  const y = (pitch: number) =>
    height - 19 - ((pitch - low) * (height - 38)) / (high - low);
  return (
    <figure className="ms-score">
      <svg viewBox={'0 0 ' + width + ' ' + height} aria-hidden="true" focusable="false">
        {p.starts.map((_, i) => (
          <g key={i}>
            <line
              x1={x(i)}
              x2={x(i)}
              y1="5"
              y2={height - 5}
              stroke={active === i ? 'var(--gold)' : '#ffffff21'}
              strokeDasharray={active === i ? '' : '3 5'}
            />
            {hidden && (
              <circle
                cx={x(i)}
                cy={height / 2}
                r={active === i ? 8 : 5}
                fill={active >= i ? 'var(--gold)' : '#79778e'}
              />
            )}
          </g>
        ))}
        {!hidden &&
          p.voices.map((line, j) => (
            <g
              key={j}
              style={{
                color:
                  j === p.voice ? 'var(--gold)' : j === 0 ? 'var(--lh)' : 'var(--rh)',
              }}
              opacity={j === p.voice ? 1 : 0.6}
            >
              <polyline
                points={line.map((n, i) => x(i) + ',' + y(n)).join(' ')}
                stroke="currentColor"
                strokeWidth={j === p.voice ? 3 : 1.8}
                strokeLinejoin="round"
                fill="none"
              />
              {line.map((n, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(n)}
                  r={active === i ? 8 : j === p.voice ? 6 : 4}
                  fill="currentColor"
                  stroke="#201f2c"
                  strokeWidth="2"
                />
              ))}
            </g>
          ))}
      </svg>
      {hidden ? (
        <figcaption>
          {parts[p.voice]} · {p.target.length} changes
        </figcaption>
      ) : (
        <div className="ms-scroll">
          <table aria-label="Notes from top to bass">
            <tbody>
              {[2, 1, 0].map((j) => (
                <tr key={j} className={j === p.voice ? 'ms-current' : ''}>
                  <th scope="row">{parts[j]}</th>
                  {p.lines[j]!.map((n, i) => (
                    <td key={i} aria-current={i === active ? 'step' : undefined}>
                      {pretty(n)}
                    </td>
                  ))}
                </tr>
              ))}
              {labels && (
                <tr>
                  <th scope="row">Harmony</th>
                  {p.chords.map((n, i) => (
                    <td key={i}>{n}</td>
                  ))}
                </tr>
              )}
              {labels && p.study.beats && (
                <tr>
                  <th scope="row">Beats</th>
                  {p.beats.map((n, i) => (
                    <td key={i}>{n}</td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}
