import { Note } from 'tonal';
import { Treble, Bass } from '../../curriculum/Staff.tsx';
import { noteNameOf } from '../../theory.ts';
import { name, type Tone } from './bar.ts';

function layout(line: Tone[], flats: boolean, elise: boolean) {
  const bass = line.reduce((sum, t) => sum + t.pitch, 0) / line.length < 60;
  const memory = new Map<string, string>();
  const notes = line.map((t, i) => {
    const n = Note.get(noteNameOf(t.pitch, { sharps: !flats }));
    const barline = i > 0 && line[i - 1]!.at < 0 && t.at >= 0;
    if (barline) memory.clear();
    const addr = n.letter + n.oct;
    const accidental =
      (memory.get(addr) ?? '') === n.acc
        ? ''
        : n.acc === '#'
          ? '♯'
          : n.acc === 'b'
            ? '♭'
            : '♮';
    memory.set(addr, n.acc);
    const y = 40 - 5 * (n.oct! * 7 + n.step - (bass ? 18 : 30));
    const length = t.duration / (elise ? 2 : 1);
    const flags = length < 0.25 ? 3 : length < 0.5 ? 2 : length < 1 ? 1 : 0;
    return {
      x: 78 + 53 * i,
      y,
      length,
      flags,
      accidental,
      barline,
      at: t.at,
      pitch: t.pitch,
      i,
    };
  });
  // Isolated voices can have gaps, tiny ornaments and overlapping notes.
  // Use an explicitly labelled pitch study in those cases.
  const rhythm = notes.every(
    (n, i) =>
      [0.125, 0.25, 0.375, 0.5, 0.75, 1, 1.5, 2, 3, 4].includes(n.length) &&
      (i === 0
        ? n.at <= 0
        : Math.abs(n.at - line[i - 1]!.at - line[i - 1]!.duration) < 0.001)
  );
  const groups: (typeof notes)[] = [];
  for (const n of notes) {
    const last = groups.at(-1)?.at(-1);
    if (
      rhythm &&
      last &&
      n.flags &&
      n.length === last.length &&
      Math.floor(n.at) === Math.floor(last.at)
    )
      groups.at(-1)!.push(n);
    else groups.push([n]);
  }
  return { bass, rhythm, groups, notes };
}

export default function Line({
  line,
  cursor,
  labels,
  flats,
  elise,
}: {
  line: Tone[];
  cursor: number;
  labels: boolean;
  flats: boolean;
  elise: boolean;
}) {
  const { notes, groups, rhythm, bass } = layout(line, flats, elise);
  const width = notes.length * 53 + 60;
  const top = Math.min(-24, ...notes.map((n) => n.y - 16));
  const bottom = Math.max(67, ...notes.map((n) => n.y + 16));
  const clef = bass ? 'Bass' : 'Treble';
  return (
    <div className="bar-paper">
      <div className="bar-paper-label">
        <span>
          {clef} ·{' '}
          {rhythm ? (line[0]!.at < 0 ? 'Pickup included' : 'One line') : 'Pitches only'}
        </span>
        <span>
          {Math.min(cursor + 1, notes.length)} of {notes.length}
        </span>
      </div>
      <svg
        role="img"
        aria-label={clef + ' clef. ' + line.map((n) => name(n.pitch, flats)).join(', ')}
        viewBox={'0 ' + top + ' ' + width + ' ' + (bottom - top + (labels ? 21 : 0))}
        style={{ maxWidth: width * 1.5 }}
      >
        {[0, 10, 20, 30, 40].map((y) => (
          <path key={y} d={'M0 ' + y + 'h' + width} stroke="currentColor" opacity=".65" />
        ))}
        {bass ? <Bass /> : <Treble />}
        {groups.map((group) => {
          const first = group[0]!,
            last = group.at(-1)!;
          const ys = group.map((n) => n.y);
          const up = Math.min(...ys) + Math.max(...ys) > 40;
          const dx = up ? 5.45 : -5.45;
          const end = up ? Math.min(...ys) - 30 : Math.max(...ys) + 30;
          return (
            <g key={first.i}>
              {group.map((n) => {
                const length = rhythm ? n.length : 1;
                const ledgers: number[] = [];
                for (let y = -10; y >= n.y; y -= 10) ledgers.push(y);
                for (let y = 50; y <= n.y; y += 10) ledgers.push(y);
                return (
                  <g key={n.i} transform={'translate(' + n.x + ',0)'}>
                    {n.barline && <path d="M-28 0v40" stroke="currentColor" />}
                    {n.i === cursor && (
                      <rect
                        x="-21"
                        y={top + 2}
                        width="43"
                        height={bottom - top - 4}
                        rx="8"
                        fill="#e7b152"
                        opacity=".36"
                      />
                    )}
                    {ledgers.map((y) => (
                      <path
                        key={y}
                        d={'M-10 ' + y + 'h20'}
                        stroke="currentColor"
                        strokeWidth="1.4"
                      />
                    ))}
                    <g fill={n.i < cursor ? '#497665' : 'currentColor'}>
                      {n.accidental && (
                        <text x="-19" y={n.y + 7} fontSize="21">
                          {n.accidental}
                        </text>
                      )}
                      <ellipse
                        cy={n.y}
                        rx="6.45"
                        ry="4.55"
                        transform={'rotate(-19 0 ' + n.y + ')'}
                      />
                      {length >= 2 && (
                        <ellipse
                          cy={n.y}
                          rx="4.2"
                          ry="2.7"
                          fill="#fcf8ef"
                          transform={'rotate(-19 0 ' + n.y + ')'}
                        />
                      )}
                      {length < 4 && (
                        <rect
                          x={dx - 0.8}
                          y={Math.min(n.y, end)}
                          width="1.6"
                          height={Math.abs(end - n.y)}
                        />
                      )}
                      {[0.375, 0.75, 1.5, 3].includes(length) && (
                        <circle cx="11" cy={n.y % 10 ? n.y : n.y - 5} r="1.65" />
                      )}
                      {labels && (
                        <text y={bottom + 13} textAnchor="middle" fontSize="14">
                          {name(n.pitch, flats)}
                        </text>
                      )}
                    </g>
                  </g>
                );
              })}
              {rhythm &&
                Array.from({ length: first.flags }, (_, i) => {
                  const y = end + (up ? 1 : -1) * 6 * i;
                  return group.length > 1 ? (
                    <rect
                      key={i}
                      x={first.x + dx - 0.8}
                      y={up ? y : y - 3.6}
                      width={last.x - first.x + 1.6}
                      height="3.6"
                      fill="currentColor"
                    />
                  ) : (
                    <path
                      key={i}
                      transform={
                        'translate(' +
                        (first.x + dx) +
                        ' ' +
                        y +
                        ') scale(1 ' +
                        (up ? 1 : -1) +
                        ')'
                      }
                      d="M0 0Q14 8 8 20Q11 10 0 5Z"
                      fill="currentColor"
                    />
                  );
                })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
