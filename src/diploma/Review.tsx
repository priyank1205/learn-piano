import { useState } from 'react';
import { useSave } from './useSave.tsx';
import Icon from '../Icon.tsx';
import { store, useProgressStore } from '../store/index.ts';
import { courses } from '../song/course/plan.ts';
import { daysBetween } from '../store/weeks.ts';
import { barUrl, studioUrl } from './course.ts';
import { clear, diplomaPlan, recital, type Hearing, type WorkProgress } from './plan.ts';

const date = (ts: number) =>
  new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
const sourceName = { self: 'Me', listener: 'Listener', teacher: 'Teacher' };
const takeUrl = (id: string, take: string) =>
  '#/portfolio?take=' + encodeURIComponent(take) + '&piece=' + id + '&diploma=' + id;
const message = (h: Hearing) =>
  !h.ease
    ? 'Let your hands rest. Next time, shorten the group and listen for the first sign of effort.'
    : !h.flow
      ? 'Restart one bar before the break. Carry on to the next landing without going back.'
      : !h.sound
        ? 'Record just the outside lines. Put the middle notes back and check whether the same voice still leads.'
        : 'Keep the sound you described. Test it again on a different day.';
export function History({ history }: { history: Hearing[] }) {
  if (!history.length) return null;
  return (
    <details className="dp-history">
      <summary>My reviews · {history.length}</summary>
      {history.map((h, i) => (
        <article key={i}>
          <small>
            {sourceName[h.source]} · {date(h.ts)}
            {h.minutes ? ' · ' + h.minutes + ' min' : ''}
            {h.bar ? ' · Bar ' + h.bar : ''} · {clear(h) ? 'Controlled' : 'Revisit'}
          </small>
          <p>{h.note}</p>
          {h.take && (
            <a className="text-link" href={takeUrl(h.id, h.take)}>
              Hear this take
            </a>
          )}
        </article>
      ))}
    </details>
  );
}
export function Intention({ id }: { id: string }) {
  const { settings } = useProgressStore();
  const original = settings.diploma?.intentions?.[id] ?? '';
  const [note, set] = useState(original);
  const { save, busy, error } = useSave();
  return (
    <form
      className="dp-input"
      onSubmit={(e) => {
        e.preventDefault();
        void save({
          intentions: { ...store.settings.diploma?.intentions, [id]: note.trim() },
        });
      }}
    >
      <label>
        What should someone hear?
        <textarea
          rows={2}
          maxLength={250}
          value={note}
          onChange={(e) => set(e.target.value)}
          placeholder="One sentence about the sound you want"
        />
      </label>
      {note.trim() !== original ? (
        <button disabled={busy}>Save intention</button>
      ) : (
        original && <small role="status">Intention saved</small>
      )}
      {error}
    </form>
  );
}
type Mark = 'flow' | 'ease' | 'sound';
export function Review({ p, now }: { p?: WorkProgress; now: number }) {
  const { sessions, settings } = useProgressStore();
  const { next, finished } = diplomaPlan(settings, sessions, now);
  const work = p?.work;
  const id = work?.id ?? recital;
  const { save, busy, error } = useSave();
  const [by, choose] = useState<Hearing['source']>(work ? 'self' : 'listener');
  const [marks, set] = useState<Partial<Record<Mark, boolean>>>({});
  const [saved, confirm] = useState<Hearing>();
  const [attached, attach] = useState(false);
  const [bar, at] = useState('');
  const [minutes, time] = useState('');
  const [note, write] = useState('');
  const take =
    work &&
    sessions
      .flatMap((r) => r.studies ?? [])
      .map((a) => a.performance)
      .filter(
        (t) =>
          t?.selection.song === work.id &&
          t.source === 'midi' &&
          t.recital &&
          t.selection.full &&
          t.selection.from === 1 &&
          t.selection.to === courses[work.id].bars &&
          t.selection.part === 'together' &&
          !t.take.assisted &&
          t.ts <= now &&
          daysBetween(t.ts, now) === 0
      )
      .sort((a, b) => b!.ts - a!.ts)[0];
  const questions: [Mark, string][] = [
    [
      'flow',
      work
        ? 'Whole work at a musical pace, without a restart?'
        : 'All six works in order, without a restart?',
    ],
    ['ease', 'Did the last page feel as free as the first?'],
    [
      'sound',
      work
        ? 'Did the intended line, balance and colour come through?'
        : 'Did the changes of style and sound carry to the audience?',
    ],
  ];
  const ready =
    questions.every(([k]) => marks[k] !== undefined) &&
    note.trim() &&
    (work || Number(minutes) > 0);
  async function submit() {
    if (!ready) return;
    const entry: Hearing = {
      ts: Date.now(),
      id,
      source: by,
      flow: !!marks.flow,
      ease: !!marks.ease,
      sound: !!marks.sound,
      note: note.trim(),
      bar: bar ? Number(bar) : undefined,
      minutes: minutes ? Number(minutes) : undefined,
      take: attached ? take?.id : undefined,
    };
    if (await save({ reviews: [...(store.settings.diploma?.reviews ?? []), entry] }))
      confirm(entry);
  }
  if (saved)
    return (
      <div className="dp-stack" role="status">
        <strong>{clear(saved) ? 'Performance logged' : 'One thing to revisit'}</strong>
        <p>{message(saved)}</p>
        {!work && finished && clear(saved) && (
          <a className="action primary" href="#/concert?diploma">
            Check concert readiness <Icon name="arrow" size={15} />
          </a>
        )}
        {work && !clear(saved) && (
          <a
            className="text-link"
            href={
              saved.ease
                ? barUrl(work, saved.bar ?? work.recover)
                : '#/technique?movement=pause'
            }
          >
            {saved.ease
              ? 'Practise bar ' + (saved.bar ?? work.recover)
              : 'Check physical ease'}{' '}
            <Icon name="arrow" size={15} />
          </a>
        )}
        {work &&
          next?.work.id === work.id &&
          next.prepared &&
          !next.repair &&
          !next.pending && (
            <a className="action primary" href="#/exam?review">
              Ask a teacher to listen <Icon name="arrow" size={15} />
            </a>
          )}
        {work && (next?.work.id !== work.id || (!next.prepared && !next.repair)) && (
          <a
            className="action primary"
            href={
              next
                ? studioUrl(next.work.id) +
                  '&step=' +
                  (next.prepared && !next.repair ? 'perform' : 'learn')
                : '#/diploma?recital'
            }
          >
            Next assignment <Icon name="arrow" size={15} />
          </a>
        )}
        <button
          onClick={() => {
            confirm(undefined);
            set({});
            write('');
            time('');
            at('');
            attach(false);
          }}
        >
          Log another performance
        </button>
      </div>
    );
  return (
    <form
      className="dp-stack dp-review"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <h3>{work ? 'Review today’s performance' : 'Review today’s recital'}</h3>
      <p>
        {work
          ? 'Use your own take or feedback from someone who heard the whole work.'
          : 'Ask someone who heard the full programme. Include a teacher on at least one day.'}{' '}
        These observations are saved separately from MIDI results.
      </p>
      {take && (
        <label className="dp-attach">
          <input
            type="checkbox"
            checked={attached}
            onChange={(e) => attach(e.target.checked)}
          />{' '}
          Link today’s latest MIDI recital <a href={takeUrl(id, take.id)}>Listen</a>
        </label>
      )}
      <div className="dp-check">
        <span>Whose feedback?</span>
        <div className="dp-actions">
          {(['self', 'listener', 'teacher'] as const)
            .filter((x) => work || x !== 'self')
            .map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={by === x}
                onClick={() => choose(x)}
              >
                {sourceName[x]}
              </button>
            ))}
        </div>
      </div>
      {questions.map(([k, q]) => (
        <div key={k} className="dp-check" role="group" aria-label={q}>
          <span>{q}</span>
          <div className="dp-actions">
            {[true, false].map((ok) => (
              <button
                key={String(ok)}
                type="button"
                aria-pressed={marks[k] === ok}
                onClick={() => set({ ...marks, [k]: ok })}
              >
                {ok ? 'Yes' : 'Revisit'}
              </button>
            ))}
          </div>
        </div>
      ))}
      {marks.ease === false && (
        <p>
          Pause here. If playing hurts, stop for today.{' '}
          <a href="#/technique?movement=pause">Check for effort</a>
        </p>
      )}
      <div className="dp-input">
        <label>
          One thing to keep or change
          <textarea
            rows={2}
            required
            maxLength={400}
            value={note}
            onChange={(e) => write(e.target.value)}
            placeholder="What made the difference?"
          />
        </label>
        {work ? (
          <label>
            Bar (optional)
            <input
              type="number"
              min={1}
              max={courses[work.id].bars}
              value={bar}
              onChange={(e) => at(e.target.value)}
            />
          </label>
        ) : (
          <label>
            Minutes played
            <input
              required
              type="number"
              min={1}
              max={180}
              value={minutes}
              onChange={(e) => time(e.target.value)}
            />
          </label>
        )}
      </div>
      <button className="primary" disabled={busy || !ready}>
        Save review
      </button>
      {error}
    </form>
  );
}
