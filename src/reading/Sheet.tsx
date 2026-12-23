import { memo, useEffect, useRef, useState } from 'react';
import { Note } from 'tonal';
import { Bass, Treble } from '../curriculum/Staff.tsx';
import type { Mark, Score, Staff } from './music.ts';

function ordinate(name: string, staff: Staff) {
  const note = Note.get(name);
  return 40 - 5 * (note.oct! * 7 + note.step - (staff === 'treble' ? 30 : 18));
}

function Sign({ symbol, x, y }: { symbol: string; x: number; y: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'} fill="currentColor">
      {symbol === '#' ? (
        <path d="M-3 -10h1.3v22H-3zM2 -12h1.3v22H2zM-5 -4l10 -3v3l-10 3zM-5 3l10 -3v3l-10 3z" />
      ) : symbol === 'b' ? (
        <path
          fillRule="evenodd"
          d="M-3 -14h1.4v12Q7 -7 4 1Q3 4 -3 7zM-1.6 0v5Q4 -1 0 -1Z"
        />
      ) : (
        <path
          d="M-3.6 -12h1.3v7l6 -2v19H2.4V5l-6 2ZM-2.3 -2v6l4.7 -1.6v-6Z"
          fillRule="evenodd"
        />
      )}
    </g>
  );
}

function NoteRest({ length, bar }: { length: number; bar: boolean }) {
  // A whole rest hangs from its line, a half rest sits on the one below.
  if (bar || length >= 8)
    return (
      <rect
        x="-7"
        y={bar || length >= 12 ? 10 : 15}
        width="14"
        height="5"
        fill="currentColor"
      />
    );
  if (length < 4)
    return (
      <g fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d={length === 1 ? 'M5 11L-2 38' : 'M5 11L0 28'} />
        {(length === 1 ? [11, 19] : [11]).map((y) => (
          <g key={y} transform={'translate(' + (11 - y) * 0.26 + ' ' + y + ')'}>
            <path d="M5 0Q1 5 -3 2" />
            <circle cx="-3.5" cy="0.8" r="1.6" fill="currentColor" />
          </g>
        ))}
      </g>
    );
  return (
    <path
      d="M-4 4L4 14L0 21L5 27Q-4 23 -1 35Q-11 24 1 24L-5 18L0 11Z"
      fill="currentColor"
    />
  );
}

function glyphs(events: Mark[], signature: number, unit: number) {
  const memory = new Map<string, string>();
  const altered = (signature < 0 ? 'BEADGCF' : 'FCGDAEB').slice(0, Math.abs(signature));
  const notes = events.map((m) => ({
    ...m,
    heads: m.names.map((name) => {
      const n = Note.get(name);
      const line = n.letter + n.oct;
      const expected =
        memory.get(line) ??
        (altered.includes(n.letter) ? (signature < 0 ? 'b' : '#') : '');
      memory.set(line, n.acc);
      return {
        y: ordinate(name, m.staff),
        symbol: n.acc === expected ? '' : n.acc || 'natural',
      };
    }),
  }));
  // Beam only equal subdivisions within a beat. Stems share one end
  // so the beam stays connected even on wide skips.
  const groups: (typeof notes)[] = [];
  for (const note of notes) {
    const previous = groups.at(-1)?.at(-1);
    if (
      previous?.heads.length &&
      note.heads.length &&
      note.length <= 2 &&
      previous.length === note.length &&
      Math.floor(previous.tick / unit) === Math.floor(note.tick / unit)
    )
      groups.at(-1)!.push(note);
    else groups.push([note]);
  }
  return groups;
}

function Bar({
  score,
  bar,
  staff,
  width,
  active,
  fade,
}: {
  score: Score;
  bar: number;
  staff: Staff;
  width: number;
  active?: number;
  fade: boolean;
}) {
  const { page } = score;
  const span = page.unit * page.meter;
  const events = score.marks.filter((m) => m.bar === bar && m.staff === staff);
  const groups = glyphs(events, page.signature, page.unit);
  // Share the same columns across staves. Reserve space for a sign in
  // a sixteenth run before distributing the remaining width by duration.
  const ticks = Array.from(
    new Set(score.marks.filter((m) => m.bar === bar).map((m) => m.tick))
  ).sort((a, b) => a - b);
  const padding = Math.min(28, (width - 30) / ticks.length);
  const x = (tick: number) =>
    24 +
    ticks.indexOf(tick) * padding +
    (tick * (width - 30 - padding * ticks.length)) / span;
  return (
    <>
      {groups.map((group) => {
        const ys = group.flatMap((g) => g.heads.map((h) => h.y));
        if (!ys.length)
          return (
            <g
              key={group[0]!.tick}
              transform={
                'translate(' +
                (group[0]!.length === span ? width / 2 : x(group[0]!.tick)) +
                ' 0)'
              }
            >
              <NoteRest length={group[0]!.length} bar={group[0]!.length === span} />
            </g>
          );
        const top = Math.min(...ys),
          bottom = Math.max(...ys);
        const up = (top + bottom) / 2 > 20;
        const stem = up ? 5.3 : -5.3;
        const end = up ? top - 31 : bottom + 31;
        const beam = group.length > 1;
        const left = x(group[0]!.tick) + stem;
        return (
          <g key={group[0]!.tick}>
            {beam &&
              [0, ...(group[0]!.length === 1 ? [up ? 7 : -7] : [])].map((offset) => (
                <path
                  key={offset}
                  d={
                    'M' +
                    (left - 0.8) +
                    ' ' +
                    (end + offset) +
                    'H' +
                    (x(group.at(-1)!.tick) + stem + 0.8)
                  }
                  stroke="currentColor"
                  strokeWidth="4.2"
                />
              ))}
            {group.map(({ heads, tick, length, tie, fingers }) => {
              const time = (bar - score.start) * page.meter + tick / page.unit;
              const current =
                !tie && active !== undefined && Math.abs(time - active) < 0.001;
              const hollow = length >= 8;
              const whole = length === 16;
              const tied = events.find((n) => n.tick === tick + length && n.tie);
              const filled = current ? '#9b4a0a' : 'currentColor';
              const fingerY =
                staff === 'treble'
                  ? Math.min(-9, (up ? end : top) - 9)
                  : Math.max(57, (up ? bottom : end) + 17);
              // The marker grows to hold a finger number beyond a high or low beam.
              const from = Math.min(-26, fingers ? fingerY - 14 : 0);
              const to = Math.max(68, fingers ? fingerY + 6 : 0);
              return (
                <g
                  key={tick}
                  transform={'translate(' + x(tick) + ' 0)'}
                  opacity={fade && active !== undefined && time < active ? 0.14 : 1}
                >
                  {current && (
                    <g>
                      <rect
                        x="-13"
                        width="26"
                        y={from}
                        height={to - from}
                        rx="8"
                        fill="#f6bd51"
                        opacity=".34"
                      />
                      {from === -26 && <path d="M-4 -32h8l-4 5z" fill="#a95d19" />}
                    </g>
                  )}
                  {fingers && (
                    <text
                      y={fingerY}
                      textAnchor="middle"
                      fontSize="12.5"
                      fontWeight="600"
                      letterSpacing=".09em"
                      fill="#8c5313"
                    >
                      {fingers}
                    </text>
                  )}
                  {heads.map(({ symbol, y }) => (
                    <g key={y}>
                      {[-30, -20, -10, 50, 60, 70]
                        .filter((line) => (line < 0 ? line >= y : line <= y))
                        .map((line) => (
                          <path
                            key={line}
                            d={'M-10 ' + line + 'h20'}
                            stroke="currentColor"
                            strokeWidth="1.25"
                          />
                        ))}
                      {symbol && <Sign x={-14} y={y} symbol={symbol} />}
                      <ellipse
                        rx={whole ? 7 : 6}
                        ry="4.4"
                        cy={y}
                        transform={'rotate(-19 0 ' + y + ')'}
                        fill={filled}
                      />
                      {hollow && (
                        <ellipse
                          rx={whole ? 3 : 4.3}
                          ry={whole ? 3.9 : 2.3}
                          cy={y}
                          transform={'rotate(-28 0 ' + y + ')'}
                          fill={current ? '#fbe2ad' : '#faf6ec'}
                        />
                      )}
                      {(length === 3 || length === 6 || length === 12) && (
                        <circle
                          cx="11"
                          cy={y % 10 === 0 ? y - 5 : y}
                          r="1.75"
                          fill={filled}
                        />
                      )}
                      {tied && (
                        <path
                          d={
                            'M5 ' +
                            (y + (up ? 6 : -6)) +
                            'q' +
                            (x(tick + length) - x(tick) - 10) / 2 +
                            ' ' +
                            (up ? 10 : -10) +
                            ' ' +
                            (x(tick + length) - x(tick) - 10) +
                            ' 0'
                          }
                          stroke={filled}
                          strokeWidth="1.65"
                          fill="none"
                        />
                      )}
                    </g>
                  ))}
                  {!whole && (
                    <path
                      d={
                        'M' +
                        stem +
                        ' ' +
                        (up ? heads[0]!.y : heads.at(-1)!.y) +
                        'V' +
                        end
                      }
                      stroke={filled}
                      strokeWidth="1.6"
                    />
                  )}
                  {!beam &&
                    length < 4 &&
                    (length === 1 ? [0, 8] : [0]).map((drop) => (
                      <path
                        key={drop}
                        transform={
                          'translate(' +
                          stem +
                          ' ' +
                          (end + (up ? drop : -drop)) +
                          ') scale(1 ' +
                          (up ? 1 : -1) +
                          ')'
                        }
                        d="M0 0C2 8 15 10 8 24Q10 13 0 8Z"
                        fill={filled}
                      />
                    ))}
                </g>
              );
            })}
          </g>
        );
      })}
    </>
  );
}

function System({
  score,
  bars,
  width,
  active,
  fade,
}: {
  score: Score;
  bars: number[];
  width: number;
  active?: number;
  fade: boolean;
}) {
  const { signature, meter, unit, staves } = score.page;
  // Compound time counts two dotted beats, so 6/8 is a meter of two.
  const [upper, lower] = unit === 6 ? [meter * 3, 8] : [meter, 4];
  const lines = staves.filter((s) => score.part === 'both' || s === score.part);
  const grand = lines.length > 1;
  const height = grand ? 218 : 119;
  const indent = 76 + Math.abs(signature) * 12;
  const barWidth = (width - indent - 7) / bars.length;
  return (
    <svg
      className="read-system"
      data-grand={grand}
      viewBox={'0 0 ' + width + ' ' + height}
      style={{ maxWidth: width * 1.52 }}
      role="img"
      aria-label={
        'Bars ' +
        (bars[0]! + 1) +
        ' to ' +
        (bars.at(-1)! + 1) +
        ', ' +
        lines.join(' and ') +
        ', ' +
        score.page.key +
        ', ' +
        upper +
        '/' +
        lower
      }
    >
      {lines.map((staff, i) => {
        const ys =
          signature < 0 ? [20, 5, 25, 10, 30, 15, 35] : [0, 15, -5, 10, 25, 5, 20];
        return (
          <g key={staff} transform={'translate(1 ' + (39 + i * 99) + ')'}>
            {[0, 10, 20, 30, 40].map((y) => (
              <path
                key={y}
                d={'M0 ' + y + 'H' + (width - 6)}
                stroke="currentColor"
                opacity=".69"
                strokeWidth="1"
              />
            ))}
            {staff === 'treble' ? <Treble /> : <Bass />}
            {ys.slice(0, Math.abs(signature)).map((y, j) => (
              <Sign
                key={y}
                x={51 + j * 12}
                y={y + (staff === 'bass' ? 10 : 0)}
                symbol={signature < 0 ? 'b' : '#'}
              />
            ))}
            {bars[0] === score.start && (
              <g
                fontFamily="Georgia,serif"
                fontWeight="bold"
                fontSize="23"
                fill="currentColor"
              >
                <text x={indent - 21} y={19}>
                  {upper}
                </text>
                <text x={indent - 21} y={39}>
                  {lower}
                </text>
              </g>
            )}
            {!i && <path d={'M0 0v' + (grand ? 139 : 40)} stroke="currentColor" />}
            {bars.map((bar, j) => (
              <g key={bar} transform={'translate(' + (indent + barWidth * j) + ' 0)'}>
                {!i && score.bars > 1 && (
                  <text
                    y="-23"
                    x="-1"
                    fontSize="11"
                    fontWeight="600"
                    fill="currentColor"
                    opacity=".56"
                  >
                    {bar + 1}
                  </text>
                )}
                <Bar
                  score={score}
                  bar={bar}
                  staff={staff}
                  width={barWidth}
                  active={active}
                  fade={fade}
                />
                {!i && (
                  <path
                    d={'M' + barWidth + ' 0v' + (grand ? 139 : 40)}
                    stroke="currentColor"
                    strokeWidth={bar === score.start + score.bars - 1 ? 3 : 1.1}
                  />
                )}
                {bar === score.start + score.bars - 1 && (
                  <path d={'M' + (barWidth - 5) + ' 0v40'} stroke="currentColor" />
                )}
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function Sheet({
  score,
  bar,
  active,
  fade = false,
  whole = false,
}: {
  score: Score;
  bar: number;
  active?: number;
  fade?: boolean;
  /** Every line at once, for looking a page over before playing it. */
  whole?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [space, resize] = useState(840);
  useEffect(() => {
    const observer = new ResizeObserver((entries) =>
      resize(entries[0]!.contentRect.width)
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const dense = score.marks.some((m) => m.length === 1);
  const perLine = Math.max(
    1,
    Math.min(score.bars, 4, Math.floor((space - 66) / (dense ? 287 : 210)))
  );
  const total = Math.ceil(score.bars / perLine);
  const shown = whole ? total : Math.min(total, 2);
  const first = Math.min(
    Math.floor((bar - score.start) / perLine),
    Math.max(0, total - shown)
  );
  const lines = Array.from({ length: shown }, (_, i) => {
    const from = (i + first) * perLine;
    return Array.from(
      { length: Math.min(perLine, score.bars - from) },
      (_, j) => score.start + from + j
    );
  });
  return (
    <div className="read-sheet" ref={ref}>
      {lines.map((bars) => (
        <System
          score={score}
          key={bars[0]}
          bars={bars}
          width={Math.max((dense ? 384 : 240) * perLine + 92, Math.min(820, space))}
          active={active}
          fade={fade}
        />
      ))}
    </div>
  );
}

export default memo(Sheet);
