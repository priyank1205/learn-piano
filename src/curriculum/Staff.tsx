import { Note } from 'tonal';
import { names, type Study } from './patterns.ts';
import { noteNameOf } from '../theory.ts';

export function Treble() {
  return (
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M 24 52 C 11 52 9 33 25 31 C 41 28 45 54 25 57 C 3 60 -1 38 12 26 C 24 15 34 8 26 -6 C 12 5 22 35 29 62 C 32 77 14 82 13 71 C 12 63 24 65 20 72 Q 19 74 17 74 C 25 78 30 72 27 62 C 20 31 8 10 26 -11 C 45 11 22 26 14 35 C 4 46 14 58 25 55 C 38 52 37 34 25 36 C 16 37 17 49 24 52Z"
      transform="translate(3 -13) scale(.83)"
    />
  );
}
export function Bass() {
  return (
    <g fill="currentColor" transform="translate(3 0)">
      <path d="M3 15 C2 -6 32 -6 30 13 C29 28 16 35 2 39 Q22 27 22 12 C22 0 8 -1 6 10 C16 4 17 21 7 20 Q3 19 3 15" />
      <circle cx="36" cy="5" r="2.6" />
      <circle cx="36" cy="15" r="2.6" />
    </g>
  );
}
function notePosition(key: number, bass: boolean, study: Study) {
  const note = Note.get(
    study.spelling?.[key] ?? noteNameOf(key, { sharps: !study.flat })
  );
  const baseline = bass ? 18 : 30; // G2 and E4, counting staff positions from C0
  const offset = note.oct! * 7 + note.step - baseline;
  return {
    y: 40 - offset * 5,
    acc: note.acc
      .replace('bb', '𝄫')
      .replace('##', '𝄪')
      .replace('b', '♭')
      .replace('#', '♯'),
  };
}

// Reading studies use one quarter note per beat. Keep complete four-beat
// measures visible so the pianist can read ahead before a change of line.
export default function Staff({ study, cursor }: { study: Study; cursor: number }) {
  const start = Math.floor(cursor / 8) * 8;
  const steps = study.steps.slice(start, start + 8);
  const hasBass = steps.some((s) => s.keys[0]! < 60);
  const hasTreble = steps.some((s) => s.keys.at(-1)! >= 60);
  const grand = hasBass && hasTreble;
  const width = 82 + steps.length * 51;
  const height = grand ? 204 : 128;
  const highest = Math.max(...steps.flatMap((s) => s.keys));
  const top =
    highest > 84
      ? Math.max(0, -notePosition(highest, false, study).y - (grand ? 24 : 31))
      : 0;
  return (
    <svg
      className="study-staff"
      viewBox={'0 ' + -top + ' ' + width + ' ' + (height + top)}
      role="img"
      aria-label={
        'Read ' +
        (grand ? 'both staves' : hasBass ? 'bass clef' : 'treble clef') +
        '. ' +
        steps.map((s) => names(s.keys, study)).join(', ')
      }
    >
      {grand && (
        <path
          d={'M2 36v125M' + (width - 3) + ' 36v125'}
          stroke="currentColor"
          opacity=".6"
        />
      )}
      {(grand ? [false, true] : [hasBass]).map((bass) => (
        <g
          key={String(bass)}
          transform={'translate(2 ' + (grand ? (bass ? 121 : 36) : 43) + ')'}
        >
          {[0, 10, 20, 30, 40].map((y) => (
            <line
              key={y}
              x1={0}
              y1={y}
              x2={width - 5}
              y2={y}
              stroke="currentColor"
              opacity=".55"
            />
          ))}
          {bass ? <Bass /> : <Treble />}
          <g
            fill="currentColor"
            fontFamily="Georgia,serif"
            fontSize="23"
            fontWeight="bold"
          >
            <text x="48" y="19">
              {study.meter}
            </text>
            <text x="48" y="39">
              4
            </text>
          </g>
          {steps.map((s, i) => {
            const active = cursor === i + start;
            const pitches = s.keys.filter((key) => key < 60 === bass);
            const notes = pitches.map((key) => notePosition(key, bass, study));
            const up = notes.length && (notes[0]!.y + notes.at(-1)!.y) / 2 > 20;
            return (
              <g key={i} transform={'translate(' + (91 + i * 51) + ' 0)'}>
                {active && (
                  <rect
                    x="-20"
                    y="-28"
                    width="40"
                    height="96"
                    rx="8"
                    fill="var(--gold)"
                    opacity=".13"
                  />
                )}
                {(i + 1) % 4 === 0 && <path d="M25 0v40" stroke="currentColor" />}
                <g
                  style={{
                    color: active
                      ? 'var(--gold)'
                      : i + start < cursor
                        ? 'var(--ok)'
                        : 'var(--ink)',
                  }}
                >
                  {notes.map(({ y, acc }) => (
                    <g key={y}>
                      {[-60, -50, -40, -30, -20, -10, 50, 60, 70]
                        .filter((n) => (n < 0 ? y <= n : y >= n))
                        .map((n) => (
                          <path
                            key={n}
                            d={'M-11 ' + n + 'h22'}
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                        ))}
                      {acc && (
                        <text x="-19" y={y + 6} fill="currentColor" fontSize="20">
                          {acc}
                        </text>
                      )}
                      <ellipse
                        cx={0}
                        cy={y}
                        rx={6.3}
                        ry={4.5}
                        transform={'rotate(-20 0 ' + y + ')'}
                        fill="currentColor"
                      />
                    </g>
                  ))}
                  {!!notes.length && (
                    <line
                      x1={up ? 5.4 : -5.4}
                      x2={up ? 5.4 : -5.4}
                      y1={notes[0]!.y + (up ? 0 : 30)}
                      y2={notes.at(-1)!.y - (up ? 30 : 0)}
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                  )}
                </g>
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}
