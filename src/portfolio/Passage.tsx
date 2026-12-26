import { compactScore } from '../keyboard/range.ts';
import { useProgressStore } from '../store/index.ts';
import { piece, songIds, type SongId } from '../song/catalog.ts';
import { hands } from '../song/course/music.ts';
import { isCourse, type Part } from '../song/course/plan.ts';
import type { Selection } from './capture.ts';
import { countBars, firstBar } from './model.ts';
export default function Passage({
  selection: s,
  choose,
}: {
  selection: Selection;
  choose: (s: Selection, reset?: boolean) => void;
}) {
  const settings = useProgressStore().settings;
  const count = countBars(s.song, s.full);
  const numbers = Array.from({ length: count }, (_, i) => i + 1);
  return (
    <>
      <div className="pf-row pf-between">
        <h3>Choose a passage</h3>
        <button onClick={() => choose({ ...s, from: 1, to: count, part: 'together' })}>
          Whole piece
        </button>
      </div>
      <div className="pf-fields">
        <label>
          Piece
          <select
            value={s.song}
            onChange={(e) => {
              const next = firstBar(e.target.value as SongId);
              choose({ ...next, compact: !next.full || compactScore(settings) }, true);
            }}
          >
            {songIds.map((id) => (
              <option key={id} value={id}>
                {piece(id).title}
              </option>
            ))}
          </select>
        </label>
        {isCourse(s.song) && (
          <label>
            Version
            <select
              value={!s.full ? 'easy' : s.compact ? '61' : 'written'}
              onChange={(e) =>
                choose(
                  {
                    ...s,
                    full: e.target.value !== 'easy',
                    compact: e.target.value !== 'written',
                    from: 1,
                    to: 1,
                  },
                  true
                )
              }
            >
              <option value="61">61-key score</option>
              <option value="written">As written</option>
              <option value="easy">8-bar version</option>
            </select>
          </label>
        )}
        <label>
          Hand
          <select
            value={s.part}
            onChange={(e) => choose({ ...s, part: e.target.value as Part })}
          >
            {(['right', 'left', 'together'] as const).map((p) => (
              <option key={p} value={p}>
                {hands[p]}
              </option>
            ))}
          </select>
        </label>
        <label>
          From bar
          <select
            value={s.from}
            onChange={(e) => {
              const from = Number(e.target.value);
              choose({ ...s, from, to: s.from === s.to ? from : Math.max(from, s.to) });
            }}
          >
            {numbers.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          To bar
          <select
            value={s.to}
            onChange={(e) => choose({ ...s, to: Number(e.target.value) })}
          >
            {numbers.slice(s.from - 1).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}
