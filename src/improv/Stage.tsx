import { pretty } from '../theory/music.ts';
import { noteNameOf } from '../theory.ts';
import { circle } from '../theory/tonality.ts';
import Icon from '../Icon.tsx';
import { grooves, type Groove, type Lesson } from './lessons.ts';
import { cycle, type Score, type Setup, type Hit } from './score.ts';
import type { Band } from './useBand.ts';
import type { Draft } from '../theory/studio.ts';

const numbers = [1, 2, 3, 4];
const name = (p: number, key: string) =>
  pretty(noteNameOf(p, { sharps: !key.includes('b') && key !== 'F' }));

function Waves() {
  return (
    <svg
      className="imp-waves"
      viewBox="0 0 940 170"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {Array.from({ length: 14 }, (_, i) => (
        <path
          key={i}
          d={
            'M-5 ' +
            (137 + i * 2) +
            ' C 180 ' +
            (195 - i * 10) +
            ' 297 ' +
            (85 + i * 8) +
            ' 440 ' +
            (115 + i * 4) +
            ' S 759 ' +
            (203 - i * 12) +
            ' 950 ' +
            (38 + i * 9)
          }
          fill="none"
          stroke="currentColor"
          strokeWidth={i === 0 ? 1.4 : 0.75}
          opacity={0.36 - i * 0.018}
        />
      ))}
      {[
        [770, 25],
        [654, 64],
        [850, 34],
        [714, 96],
        [562, 26],
        [124, 42],
        [42, 78],
        [340, 56],
        [880, 92],
        [230, 68],
        [810, 114],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={i % 3 === 0 ? 1.65 : 1}
          fill="currentColor"
          opacity={0.55}
        />
      ))}
    </svg>
  );
}

export function Stage({
  band: b,
  music: m,
  setup: s,
}: {
  band: Band;
  music: Score;
  setup: Setup;
}) {
  const bar = m.bars[b.index]!;
  const active = !!b.mode && !b.counting;
  const beat = Math.floor(b.beat);
  const at = ((beat % m.meter) + m.meter) % m.meter;
  const simple = s.id === 'spark' || s.id === 'breath';
  const label = b.counting
    ? 'Count in'
    : b.paused !== undefined
      ? 'Paused'
      : !b.mode
        ? 'Ready'
        : b.mode === 'demo'
          ? 'Example'
          : bar.section;
  const current = b.counting
    ? 'Get ready'
    : b.paused !== undefined
      ? 'Paused'
      : b.mode === 'demo'
        ? 'Listen'
        : !b.mode
          ? m.meter + ' clicks to start'
          : bar.section;
  const page = Math.floor(b.index / 4) * 4;
  return (
    <div className="imp-stage">
      <Waves />
      <div className="imp-console">
        <div>
          <small>
            {b.mode || b.paused !== undefined
              ? 'Bar ' + (b.index + 1) + ' of ' + s.bars
              : s.bars + ' bars · ' + Math.ceil((m.beats * 60) / s.tempo) + ' sec'}
          </small>
          <strong role="status">{current}</strong>
        </div>
        <div className="imp-count" aria-label={label}>
          {numbers.slice(0, m.meter).map((n, i) => (
            <span key={n} aria-current={b.mode && i === at ? 'step' : undefined}>
              {n}
            </span>
          ))}
        </div>
        <div>
          <small>
            {s.lights
              ? bar.low.length
                ? s.id === 'shell'
                  ? 'Shell & melody'
                  : 'Bass & melody'
                : simple
                  ? 'Your key'
                  : 'Try these notes'
              : 'Backing'}
          </small>
          <strong className="imp-keys">
            {s.lights
              ? [...bar.low, ...bar.melody].map((n) => name(n, s.key)).join(' ')
              : s.backing
                ? grooves[s.groove]
                : 'Solo'}
          </strong>
        </div>
      </div>
      {simple ? (
        <div className="imp-line">
          <i style={{ width: (active ? (100 * b.beat) / m.beats : 0) + '%' }} />
        </div>
      ) : (
        <div className="imp-chords">
          {m.bars.slice(page, page + 4).map((c, i) => (
            <div key={i} aria-current={page + i === b.index ? 'step' : undefined}>
              <small>{page + i + 1}</small>
              {pretty(c.symbol)}
              {c.listen && <Icon name="ear" size={15} />}
              {active && page + i === b.index && (
                <i style={{ width: (100 * (b.beat % m.meter)) / m.meter + '%' }} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Options({
  setup: s,
  change,
  draft,
  lesson,
}: {
  setup: Setup;
  change: (s: Setup) => void;
  draft?: Draft;
  lesson: Lesson;
}) {
  const size = cycle(s.groove);
  return (
    <details className="read-tools imp-settings">
      <summary>
        <Icon name="sliders" size={16} />
        {pretty(s.key)} · {s.tempo} bpm · {s.backing ? grooves[s.groove] : 'Solo'} ·
        Adjust
      </summary>
      <div className="read-buttons">
        {s.id === 'jam' && (
          <>
            <label>
              Style
              <select
                value={s.groove}
                onChange={(e) => {
                  const groove = e.target.value as Groove;
                  const custom = groove === 'draft' ? draft : undefined;
                  change({
                    ...s,
                    groove,
                    bars: Math.max(8, cycle(groove)),
                    draft: custom,
                    key: custom?.key ?? s.key,
                    tempo: custom?.tempo ?? s.tempo,
                  });
                }}
              >
                {Object.entries(grooves)
                  .filter(([g]) => g !== 'draft' || draft)
                  .map(([g, title]) => (
                    <option key={g} value={g}>
                      {title}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Bars
              <select
                value={s.bars}
                onChange={(e) => change({ ...s, bars: Number(e.target.value) })}
              >
                {[1, 2, 4, 8]
                  .filter((v) => v * size <= 48)
                  .map((n) => (
                    <option key={n}>{n * size}</option>
                  ))}
              </select>
            </label>
          </>
        )}
        <label>
          Key
          <select value={s.key} onChange={(e) => change({ ...s, key: e.target.value })}>
            {circle.map((key) => (
              <option key={key} value={key}>
                {pretty(key)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tempo
          <input
            aria-label="Tempo"
            type="range"
            min="50"
            max="140"
            step="1"
            value={s.tempo}
            onChange={(e) => change({ ...s, tempo: Number(e.target.value) })}
          />
          {s.tempo} bpm
        </label>
        <label>
          <input
            type="checkbox"
            checked={s.lights}
            onChange={() => change({ ...s, lights: !s.lights })}
          />
          Key lights
        </label>
        {!lesson.solo && (
          <label>
            <input
              type="checkbox"
              checked={s.backing}
              onChange={() => change({ ...s, backing: !s.backing })}
            />
            Backing piano
          </label>
        )}
      </div>
      {s.id === 'jam' && (
        <a className="text-link" href="#/theory?write">
          Write and save your own backing chords <Icon name="arrow" />
        </a>
      )}
    </details>
  );
}

export function Roll({ notes, music, band }: { notes: Hit[]; music: Score; band: Band }) {
  const pitches = notes.map((n) => n.pitch);
  const high = Math.max(...pitches);
  const low = Math.min(...pitches);
  const unit = 800 / music.beats;
  const height = Math.max(6, high - low);
  return (
    <svg
      className="imp-roll"
      viewBox="0 0 800 112"
      preserveAspectRatio="none"
      role="img"
      aria-label={
        'Your ' + notes.length + ' notes from left to right. Higher notes sit higher.'
      }
    >
      {music.bars.map((b, i) => (
        <rect
          key={i}
          x={i * music.meter * unit}
          width={music.meter * unit - 2}
          height="112"
          fill={b.listen ? '#423749' : '#ffffff09'}
        />
      ))}
      {notes.map((n, i) => (
        <rect
          key={i}
          x={n.beat * unit}
          y={52 - ((n.pitch - (high + low) / 2) / height) * 82}
          width={Math.max(3, n.length * unit - 1)}
          height="8"
          rx="3"
          fill={band.mode && band.beat >= n.beat ? '#a2e5d8' : '#ffcf8a'}
        />
      ))}
      {band.mode && (
        <rect x={Math.max(0, band.beat * unit)} width="2" height="112" fill="#fff" />
      )}
    </svg>
  );
}
