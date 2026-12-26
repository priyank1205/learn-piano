import { useState } from 'react';
import { useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { home, stageUrl, roomOf, rooms, tracks, type Room } from './course.ts';
import { advice, journey, type Chapter, type Plan } from './plan.ts';
import Rehearsal from './Rehearsal.tsx';
import { update } from './save.ts';
import '../musicality/musicality.css';
import './ensemble.css';

function Lines({ room }: { room: Room }) {
  return (
    <svg className="en-lines" viewBox="0 0 360 260" aria-hidden>
      <g fill="none">
        {['#fbc692', '#92dac9', ...(room === 'group' ? ['#ef92ad'] : [])].map(
          (color, i) => (
            <g
              stroke={color}
              key={i}
              transform={'rotate(' + (i === 0 ? -22 : i === 1 ? 21 : 86) + ' 200 130)'}
            >
              {Array.from({ length: 14 }, (_, j) => (
                <ellipse
                  key={j}
                  cx="200"
                  cy="130"
                  rx={152 - j * 3}
                  ry={69 - j * 3.8}
                  opacity={0.15 + j * 0.036}
                />
              ))}
              <circle fill={color} r="6" cx={i === 0 ? 88 : 312} cy="130" />
            </g>
          )
        )}
        <circle cx="200" cy="130" r="4.5" fill="#fff2df" />
        <circle cx="200" cy="130" r="15" stroke="#fff2df" opacity=".3" />
      </g>
    </svg>
  );
}
function Home({ plan, c, active }: { plan: Plan; c: Chapter; active: boolean }) {
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const role = rooms[c.room];
  const task = c.next ?? (c.done || c.waiting ? c.review : undefined);
  const t = task?.t;
  const target = t ? task.href : stageUrl(c.room);
  async function pin() {
    wait(true);
    warn('');
    try {
      await update({ active: !active, room: c.room });
    } catch {
      warn('Couldn’t save your choice. Please try again.');
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div className="mu-row mu-between">
        <h1>Ensemble playing</h1>
        <div className="mu-meter">
          <small>
            {plan.prepared} / 12 studies · {plan.finished} / 3 live projects
          </small>
          <progress value={plan.count} max={plan.total} aria-label="Ensemble progress" />
        </div>
      </div>
      <nav className="en-tabs" aria-label="Choose your role">
        {tracks.map((r) => (
          <a
            key={r}
            href={home + '?room=' + r}
            aria-current={c.room === r ? 'page' : undefined}
          >
            {rooms[r].name}
          </a>
        ))}
      </nav>
      <section className="mu-panel en-hero">
        <Lines room={c.room} />
        <span className="mu-label">
          {t
            ? (task.retry
                ? 'One refinement'
                : task.done
                  ? 'Refresh'
                  : 'Study ' + (c.tasks.indexOf(task) + 1) + ' of 4') + ' · 3–5 min'
            : role.cast}
        </span>
        <h2>
          {c.waiting && !t
            ? 'Let it settle'
            : c.done && !t
              ? 'Play another work'
              : c.title}
        </h2>
        <p>
          {t
            ? task.retry
              ? advice(task.last!, t)
              : t.focus
            : c.waiting
              ? 'Come back on a different day with ' +
                c.pair[0]!.work +
                '. Try another role meanwhile.'
              : role.challenge}
        </p>
        <div className="mu-row">
          {c.waiting && !t ? (
            <a
              className="action"
              href={home + '?room=' + tracks[(tracks.indexOf(c.room) + 1) % 3]}
            >
              Explore another role →
            </a>
          ) : (
            <a className="action primary" href={target}>
              {t ? 'Start study' : 'Prepare performance'} →
            </a>
          )}
          {t && (
            <a className="text-link" href={target + '&live'}>
              I’m with musicians
            </a>
          )}
        </div>
      </section>
      <div className="mu-row mu-between en-below">
        <small>
          {active
            ? 'Your next ensemble focus appears in Tonight and Practise.'
            : 'Practise solo, with a recording or in the same room.'}
        </small>
        <button onClick={() => void pin()} disabled={busy} aria-pressed={active}>
          {active ? 'Remove from Practise' : 'Add to Practise'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="en-list">
        <div className="mu-row mu-between">
          <h3>{role.name}</h3>
          <small>{c.count} / 4 prepared</small>
        </div>
        {c.tasks.map((x, i) => (
          <a
            key={x.t.id}
            className="en-row"
            href={x.href}
            aria-current={x === task ? 'step' : undefined}
          >
            <span>0{i + 1}</span>
            <b>{x.t.title}</b>
            <small>
              {x.retry
                ? 'Refine'
                : x.live
                  ? 'Together'
                  : x === task
                    ? 'Next'
                    : x.done
                      ? 'Prepared'
                      : 'Study'}{' '}
              →
            </small>
          </a>
        ))}
        <a className="en-row en-last" href={stageUrl(c.room)}>
          <span>◎</span>
          <b>
            {role.final}
            <small>Complete work · {role.cast}</small>
          </b>
          <small>
            {c.done
              ? 'Complete'
              : c.waiting
                ? 'Return another day'
                : c.ready
                  ? Math.min(c.pair.length, 2) + ' / 2 days'
                  : 'Live project'}{' '}
            →
          </small>
        </a>
      </div>
      <details className="mu-info">
        <summary>Can I start without a partner?</summary>
        <p>
          Yes. The cue drill checks timing with a silent moving dot. At the piano, play
          your line and trace the other part. You can also bring a recording and loop any
          section. Both routes count as preparation.
        </p>
        <p>
          For a live project, play the same complete work on two different days with the
          musicians in your chosen role. Both you and another player need to report that
          the performance held together.
        </p>
        <p>
          Feedback is recorded locally. The app cannot verify who took part. Your course
          and diploma grades stay separate.
        </p>
      </details>
      <a className="text-link" href="#/live">
        Live performance
      </a>
      <a href="#/musicality?expression" className="text-link">
        Expressive mastery →
      </a>
    </>
  );
}
export default function Ensemble({ query }: { query: URLSearchParams }) {
  const state = useProgressStore().settings.ensemble;
  const now = usePracticeTime();
  const [updated, refresh] = useState(0);
  const plan = journey(state, Math.max(updated, now));
  const study = plan.chapters
    .flatMap((c) => c.tasks)
    .find((x) => x.t.id === query.get('study'));
  const project = roomOf(query.get('perform'));
  const room =
    study?.t.room ??
    project ??
    roomOf(query.get('room')) ??
    plan.next?.room ??
    state?.room;
  const c = plan.chapters.find((v) => v.room === room) ?? plan.chapters[0]!;
  return (
    <section className="mu en">
      <div className="mu-row mu-between">
        <a
          className="text-link"
          href={study || project ? home + '?room=' + c.room : '#/path'}
        >
          ← {study || project ? 'Ensemble playing' : 'Path'}
        </a>
        <span className="mu-label">Phase 4 · Collaboration</span>
      </div>
      {study || project ? (
        <Rehearsal
          task={study}
          c={c}
          refresh={refresh}
          direct={query.has('live')}
          solo={query.has('solo')}
        />
      ) : (
        <Home plan={plan} c={c} active={!!state?.active} />
      )}
    </section>
  );
}
