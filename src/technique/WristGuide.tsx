import { useState } from 'react';
import type { Movement } from './movement.ts';

const views = {
  follow: ['Find the starting key', 'Travel together', 'Land without a kink'],
  turn: ['Start over E', 'Share a tiny turn', 'Return to E'],
  float: ['Rest on the surface', 'Sound the key', 'Let the hand follow up'],
  carry: ['Locate low C', 'Release and travel', 'Touch middle C'],
};
// Schematic views for the direction of movement only. Learners control
// each position so they can take as long as they need at the piano.
export default function WristGuide({ id }: { id: Movement['id'] }) {
  const [phase, show] = useState(0);
  if (id !== 'follow' && id !== 'turn' && id !== 'float' && id !== 'carry') return null;
  const x = 80 + phase * 53;
  const angle = phase === 1 ? -5 : 2;
  const lift = [0, 6, -16][phase]!;
  return (
    <div className="move-figure move-wrist">
      <svg viewBox="0 0 270 155" width="258" role="img" aria-label={views[id][phase]}>
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {id === 'float' ? (
            <>
              <path d="M135 103H256v17H135zM169 103v-8h87v8" opacity=".42" />
              <path
                d={'M148 ' + (phase === 1 ? 109 : 103) + 'H190'}
                stroke="var(--gold)"
                strokeWidth={4}
              />
              <g transform={'rotate(' + lift * 0.33 + ' 15 72)'}>
                <path
                  d="M12 47Q69 55 104 54Q136 48 148 62L173 92Q174 103 165 102L140 83Q122 86 103 80L12 91"
                  fill="var(--hint)"
                />
                <path d="M153 76L175 91M109 55L108 79" strokeDasharray="2 5" />
                <circle cx="107" cy="67" r="5" fill="var(--gold)" stroke="none" />
              </g>
              <path d="M200 87q14-21 0-42m-5 12 5-12 11 6" stroke="var(--gold)" />
            </>
          ) : id === 'turn' ? (
            <>
              <path
                d="M32 117H238M57 117v8h63v-8m5 0v8h63v-8M117 115V92h18v23"
                opacity=".55"
              />
              <g transform={'rotate(' + angle + ' 130 73)'}>
                <path
                  d="M43 92q-4-21 17-29l39-21q29-13 58 0l31 15q20 10 22 39l-2 14q-7 11-15-2l-8-25-27-7-14 15q-8 7-15-3l4-21-26 7-14 24q-9 11-15 1l3-21-20 18q-12 8-18-4"
                  fill="var(--hint)"
                />
                <ellipse
                  cx="126"
                  cy="58"
                  rx="32"
                  ry="21"
                  opacity=".36"
                  strokeDasharray="4 5"
                />
                <circle
                  cx={phase === 1 ? 137 : 201}
                  cy={phase === 1 ? 88 : 109}
                  r="5"
                  stroke="none"
                  fill="var(--gold)"
                />
              </g>
              <path
                d="M92 27Q139 3 174 25m-12 4 12-4-4-10M95 15l-3 12 11 2"
                stroke="var(--gold)"
              />
            </>
          ) : (
            <>
              {Array.from({ length: 9 }, (_, i) => (
                <rect
                  key={i}
                  x={18 + 26 * i}
                  y={8}
                  width={25}
                  height={63}
                  rx={2}
                  opacity=".4"
                />
              ))}
              {[1, 2, 4, 5, 6, 8].map((i) => (
                <rect
                  key={i}
                  x={11 + 26 * i}
                  y={8}
                  width={13}
                  height={35}
                  fill="#172828"
                  opacity=".95"
                  strokeWidth={1}
                />
              ))}
              <path
                d="M80 94H191l-8-6m8 6-8 6"
                strokeDasharray="5 4"
                stroke="var(--gold)"
              />
              <g
                transform={
                  'translate(' + x + ' ' + (id === 'carry' && phase === 1 ? -8 : 0) + ')'
                }
              >
                <path
                  d="M-23 150L-20 109Q-36 92-32 78l5-14q5-5 8 0l-2 13 4-27q6-7 9 0l-1 22 5-31q5-6 9 0v30l5-25q6-4 9 3v28l7-13q7-5 9 4l-3 22-12 19 4 41"
                  fill="#254440"
                  transform={id === 'carry' ? undefined : 'scale(-1 1)'}
                />
                <path d="M0 144v-61" strokeDasharray="3 5" />
                <circle cy="109" r="5" fill="var(--gold)" stroke="none" />
              </g>
            </>
          )}
        </g>
      </svg>
      <span>{views[id][phase]}</span>
      <div className="coach-actions">
        {views[id].map((v, i) => (
          <button
            key={v}
            aria-label={'Position ' + (i + 1) + ' · ' + v}
            aria-pressed={phase === i}
            onClick={() => show(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
