import { useMemo, useState, useRef } from 'react';
import Sheet from '../reading/Sheet.tsx';
import { arrangement, type Part } from '../reading/music.ts';
import { useEngraved, pageOf } from '../lesson/score.ts';
import { pages, type Study } from './course.ts';
import '../reading/reading.css';

export default function Parts({ t }: { t: Study }) {
  useEngraved(t.page);
  const [part, choose] = useState<Part>('both');
  const full = useRef<HTMLDialogElement>(null);
  const label =
    pages[t.page] +
    ' · ' +
    (t.from === 0 ? 'Pickup to bar ' : 'Bars ' + t.from + '–') +
    t.to;
  const score = useMemo(
    () => arrangement(pageOf(t.page, t.from, t.to, pages[t.page]), part),
    [part, t]
  );
  const controls = (
    <div className="mu-row" role="group" aria-label="Which part to read">
      {(['both', 'treble', 'bass'] as const).map((v) => {
        const hand = v === 'treble' ? 'upper' : 'lower';
        return (
          <button key={v} aria-pressed={v === part} onClick={() => choose(v)}>
            {v === 'both'
              ? 'Together'
              : (hand === 'upper' ? 'Upper' : 'Lower') +
                (hand === t.lead ? ' · You' : '')}
          </button>
        );
      })}
    </div>
  );
  return (
    <section className="mu-stack">
      <div className="mu-row mu-between">
        <b>{label}</b>
        <button className="text-link" onClick={() => full.current?.showModal()}>
          Fit score to screen ↗
        </button>
      </div>
      {controls}
      <div className="en-page">
        <Sheet score={score} bar={0} whole />
      </div>
      <small>
        From the piano score · Split the two lines for practice. Use your own ensemble
        parts for a full performance.
      </small>
      <dialog ref={full} aria-label="Parts on the stand" className="en-full">
        <div className="mu-row mu-between">
          {controls}
          <button onClick={() => full.current?.close()}>Close score</button>
        </div>
        <div className="en-page">
          <Sheet score={score} bar={0} whole />
        </div>
      </dialog>
    </section>
  );
}
