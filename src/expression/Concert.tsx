import { useState } from 'react';
import { studioUrl } from '../diploma/course.ts';
import { whole } from '../diploma/plan.ts';
import { recordUrl } from '../performance/plan.ts';
import { artwork } from '../song/catalog.ts';
import { store } from '../store/index.ts';
import { barLabel } from '../song/course/music.ts';
import { studio } from './course.ts';
import { type Performance, type Project, sources, results } from './plan.ts';
import { Feedback, Piano } from './Review.tsx';
import { dateOf, write } from './save.ts';

export default function Concert({
  project: p,
  refresh,
}: {
  project: Project;
  refresh: (ts: number) => void;
}) {
  const { work: w } = p;
  const [instrument, choose] = useState(
    store.settings.musicality?.expression?.instrument ?? 'fixed'
  );
  const [intention, type] = useState(
    p.history[0]?.intention ?? store.settings.diploma?.intentions?.[w.id] ?? ''
  );
  const [stage, set] = useState<'plan' | 'perform' | 'reflect' | 'saved'>('plan');
  const go = (s: typeof stage) => {
    set(s);
    window.scrollTo(0, 0);
  };
  const available = p.ready && !p.rest && !p.waiting;
  const status = p.rest
    ? 'Rest today. Check the movement with your teacher before playing again.'
    : p.done
      ? 'Two performance days and a teacher response saved.'
      : !p.ready
        ? 'Bring both readings into longer phrases first.'
        : p.waiting
          ? 'Return on another day with the same musical idea.'
          : p.days && !p.teacher
            ? 'Invite a teacher to hear this performance.'
            : p.days
              ? 'Carry the same idea into one more performance.'
              : 'Play the entire work, from the first attack through the final silence.';
  return (
    <>
      <section className="mu-panel ex-cover" style={artwork(w.id)}>
        <span className="mu-label">{p.kind} · Complete performance</span>
        <h1>{w.name}</h1>
        <p>{status}</p>
        <small>
          {Math.min(2, p.days)} of 2 days ·{' '}
          {p.teacher ? 'Teacher heard it' : 'Teacher response needed'}
        </small>
      </section>
      {stage === 'saved' ? (
        <section className="mu-panel">
          <h2>Performance saved</h2>
          <p>{p.history[0]?.note}</p>
          {p.history[0]?.result !== 'clear' && !p.rest && (
            <p>
              Go back to the moment that lost its shape. Try one of the two short studies,
              then play across the join.
            </p>
          )}
          <a className="action primary" href={studio}>
            Back to my studies
          </a>
        </section>
      ) : stage === 'plan' ? (
        <>
          <div className="ex-duet">
            {p.pair.map((s) => (
              <a className="mu-panel ex-read" href={s.href} key={s.topic.id}>
                <span className="mu-label">
                  {barLabel(s.topic)} · {s.status}
                </span>
                <h3>{s.check?.intention ?? s.topic.title}</h3>
                <p>{s.topic.carry}</p>
                <span className="text-link">Open study →</span>
              </a>
            ))}
          </div>
          {available && (
            <section className="mu-panel">
              <h2>Give both moments one direction</h2>
              <p>
                Choose what changes from the opening to the close. Decide where to hold
                back and where the strongest moment belongs.
              </p>
              <label className="mu-stack">
                My arc through the piece
                <input
                  type="text"
                  maxLength={180}
                  value={intention}
                  placeholder="At first… then… by the end…"
                  onChange={(e) => type(e.target.value)}
                />
              </label>
              <Piano value={instrument} change={choose} />
              <small>
                For a performance check, use a responsive piano with a sustain pedal. Use
                pedal only where the music calls for it.
              </small>
              <button
                disabled={!intention.trim()}
                className="primary"
                onClick={() => go('perform')}
              >
                Prepare the performance →
              </button>
            </section>
          )}
          <div className="mu-row">
            <a href={studioUrl(w.id)} className="text-link">
              Prepare in Diploma studio →
            </a>
            <a href={recordUrl(whole(w, false))} className="text-link">
              Record the whole work in Portfolio →
            </a>
          </div>
        </>
      ) : stage === 'perform' ? (
        <section className="mu-panel">
          <span className="mu-label">One uninterrupted run</span>
          <h2>{intention}</h2>
          <p>
            Use your full score or play from memory. Let a slip pass without restarting.
            Ask a listener to describe what changed before sharing your intention.
          </p>
          <p>{w.keyboard}</p>
          <div className="mu-row">
            <button className="primary" onClick={() => go('reflect')}>
              Review my performance
            </button>
            <button onClick={() => go('plan')}>Back</button>
          </div>
        </section>
      ) : (
        <>
          <Feedback
            concert
            instrument={instrument}
            allowed={instrument === 'full'}
            question={w.question}
            action="Save performance"
            complete="I played the entire work in one run and listened for both choices."
            save={async (r) => {
              const state = store.settings.musicality?.expression;
              const performance: Performance = {
                ...r,
                intention: intention.trim(),
                song: w.id,
                returns: p.pair.map((s) => s.check!.ts),
              };
              await write({
                instrument,
                performances: [performance, ...(state?.performances ?? [])],
              });
              refresh(r.ts);
              go('saved');
            }}
          />
          <button className="text-link" onClick={() => go('perform')}>
            ← My intention
          </button>
        </>
      )}
      {p.history.length > 0 && (
        <details className="mu-info">
          <summary>Performance notes · {p.history.length}</summary>
          {p.history.map((r) => (
            <div className="mu-note" key={r.ts}>
              <small>
                {dateOf(r.ts)} · {sources[r.source]} · {results[r.result]}
              </small>
              <b>{r.intention}</b>
              <p>{r.note}</p>
            </div>
          ))}
        </details>
      )}
    </>
  );
}
