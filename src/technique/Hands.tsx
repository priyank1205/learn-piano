import type { Guide, Hand } from './music.ts';

const tips = [
  [21, 96],
  [54, 39],
  [87, 23],
  [120, 34],
  [153, 60],
];
function Diagram({ left = false, active }: { left?: boolean; active?: string }) {
  return (
    <svg
      viewBox="0 0 178 195"
      aria-hidden="true"
      className={left ? 'tc-left' : 'tc-right'}
    >
      <g transform={left ? 'translate(178 0) scale(-1 1)' : undefined}>
        <path
          className="tc-palm"
          d="M65 188 C64 163 45 161 30 139 L10 106 C0 84 22 77 33 92 L45 106 Q48 109 47 101 L41 41 C39 21 66 20 67 39 L72 83 Q74 86 74 81 L74 23 C74 3 101 3 101 23 L101 80 Q102 85 104 81 L107 34 C108 16 135 16 133 37 L131 91 Q131 94 133 91 L140 60 C145 41 169 45 166 65 L159 112 C156 149 139 154 139 188"
        />
        <path
          d="M47 105 Q58 119 60 135 M80 108 Q111 97 141 109 M66 173 Q101 166 137 173"
          fill="none"
          stroke="currentColor"
          opacity=".34"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {tips.map(([x, y], i) => (
          <g
            key={i}
            transform={'translate(' + x + ' ' + y + ')'}
            data-lit={!!active?.includes(String(i + 1))}
          >
            <circle r="12.7" />
            <text y="5" textAnchor="middle" transform={left ? 'scale(-1 1)' : undefined}>
              {i + 1}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}
export default function Hands({ hand, guide }: { hand: Hand; guide?: Guide }) {
  return (
    <div className="tc-hands" aria-hidden="true">
      {hand !== 'Right' && <Diagram left active={guide?.left} />}
      {hand !== 'Left' && <Diagram active={guide?.right} />}
    </div>
  );
}

export function Seat({ spot }: { spot?: import('./movement.ts').Area | 'Feet' } = {}) {
  const position =
    spot &&
    {
      Feet: [127, 179],
      Back: [56, 90],
      Shoulders: [68, 55],
      Forearm: [110, 85],
      Wrist: [150, 82],
      Fingers: [173, 83],
    }[spot];
  return (
    <svg
      viewBox="0 0 268 202"
      role="img"
      aria-label="Side view of a pianist with feet supported and forearms near key height"
      className="tc-seat"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          opacity=".45"
          d="M14 183h241M16 119h64v8H16zM23 127v55m49-55v55M174 85h76v11h-76zm66 12v85M201 85v-6h49v6"
        />
        <path strokeWidth="4" d="M182 83h11m5 0h12m6 0h7" />
        <path
          d="M69 45q-12-5-12-19a16 16 0 1 1 32 0v5l3 6h-5q0 11-8 9v10l-12 3 2-14Z"
          fill="#282737"
        />
        <path
          strokeWidth="2.5"
          fill="#41394a"
          d="M69 50Q51 52 52 74L49 105Q48 118 63 118L107 120 114 175H130L128 111 Q128 102 115 101L84 96Q91 51 77 51Z"
        />
        <path
          fill="#393243"
          d="M64 60 85 90 Q89 94 97 93L150 86 163 87 175 85Q175 81 165 79L151 77 96 80 78 55"
        />
        <path d="M116 176v6h35q0-4-9-5l-14-4" />
        <path strokeDasharray="3 5" d="M33 86H251" opacity=".6" />
        <circle cx="91" cy="86" r="4" fill="currentColor" />
        {position && (
          <g transform={'translate(' + position.join(' ') + ')'} stroke="var(--gold)">
            <circle r={14} fill="var(--gold-14)" strokeWidth={1.4} />
            <circle r={4} fill="var(--gold)" stroke="none" />
          </g>
        )}
      </g>
    </svg>
  );
}
