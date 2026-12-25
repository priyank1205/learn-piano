import { type Entry } from '../live/plan.ts';
import { heard, rooms, sessionUrl, outcomes } from '../live/path.ts';
import { useProgressStore } from '../store/index.ts';
import { areas, date, marks, roles, rubric, votes, type Review } from './rubric.ts';
import {
  canReview,
  comparisons,
  reviewFor,
  publicRun,
  type Gate,
  type Plan,
} from './plan.ts';
import { current, windowDays } from './transfer.ts';

const statuses = {
  clear: 'Supported',
  missing: 'Need evidence',
  repair: 'Work on this',
  expired: 'Refresh',
};
export function Cards({ q }: { q: Plan }) {
  return (
    <div className="ct-checks">
      {q.gates.map((g, i) => (
        <details key={g.title} data-state={g.status}>
          <summary>
            <span className="ct-index">{g.status === 'clear' ? '✓' : i + 1}</span>
            <b>{g.title}</b>
            <small>{statuses[g.status]}</small>
          </summary>
          <div className="mu-stack ct-inset">
            <p>{g.reason}</p>
            {i === 0 &&
              q.recovery.items.map(({ step, n, status }) => (
                <a key={step} className="ct-short" href={sessionUrl(q.p.key, step)}>
                  {rooms[step].title} →
                  <small>
                    {n && date(n.ts) + ' · '}
                    {statuses[status]}
                    {n?.checked !== undefined ? ' · MIDI' : ''}
                  </small>
                </a>
              ))}
            {i === 1 && (
              <>
                <small>
                  Play the same complete work or set in order on two different days. Use
                  Hold a small room or Perform for an audience. A pause with a clear
                  return is fine. A later breakdown on the same day still counts.
                </small>
                {q.reports.map(({ n }) => (
                  <Run key={n.ts} n={n} />
                ))}
              </>
            )}
            {i === 2 && (
              <>
                <p>
                  Arrange a separate listener and specialist for each performance. Use a
                  different specialist each day, including at least one piano teacher.
                </p>
                {q.reports.map(({ n, r }) => (
                  <div className="mu-stack" key={n.ts}>
                    <b>{date(n.ts)}</b>
                    {r ? (
                      <Assessment r={r} />
                    ) : canReview(n, q.now) ? (
                      <a href={q.base + '&review=' + n.ts} className="action">
                        Pass to reviewer →
                      </a>
                    ) : (
                      <small>No review. Ask on the day of the next complete run.</small>
                    )}
                  </div>
                ))}
              </>
            )}
            {i === 3 && (
              <>
                <p>
                  Use the latest first attempt on an unfamiliar page. Timed Stage 9 papers
                  use the exam’s own marks. A teacher can check note security and pulse in
                  person on any piano.
                </p>
                {q.fresh.last && (
                  <small>
                    {date(q.fresh.last.ts)} · {q.fresh.last.cue}
                  </small>
                )}
              </>
            )}
            {i !== 0 && <GateLink g={g} q={q} />}
          </div>
        </details>
      ))}
    </div>
  );
}
function GateLink({ g, q }: { g: Gate; q: Plan }) {
  if (g.status === 'clear') return null;
  if (q.wait && !g.href.includes('review=')) return <small>{q.next.detail}</small>;
  return (
    <div className="mu-row">
      <a className="text-link" href={g.href}>
        {g.label} →
      </a>
      {g === q.expert && q.rejection && (
        <a className="text-link" href={sessionUrl(q.p.key, 'group')}>
          Recheck with a new run →
        </a>
      )}
    </div>
  );
}
function Assessment({ r }: { r: Review }) {
  return (
    <div className="ct-assessment">
      <small>
        {roles[r.role]} · {r.by} · {votes[r.vote]}
      </small>
      <b>{r.strength}</b>
      <p>
        {r.place} · {r.advice}
      </p>
      <div className="ct-marks">
        {areas.map((a) => (
          <div key={a} data-mark={r.marks[a]}>
            <span>{rubric[a].title}</span>
            <span>{marks[r.marks[a]]}</span>
          </div>
        ))}
      </div>
      <small>
        {r.piano ? 'Responsive piano with pedal' : 'Piano check missing'} ·{' '}
        {r.advanced ? 'Advanced level endorsed' : 'Advanced level unconfirmed'}
      </small>
    </div>
  );
}
function Run({ n }: { n: Entry }) {
  return (
    <div className="mu-stack">
      <b>
        {date(n.ts)} · {rooms[n.step].title}
      </b>
      <small>
        {outcomes[n.outcome]} · {Math.floor(n.duration / 60)}m {n.duration % 60}s on stage
      </small>
      {n.response ? (
        <blockquote>
          {heard[n.response.heard]}
          <p>{n.response.note}</p>
        </blockquote>
      ) : (
        <small>No audience report</small>
      )}
      {n.take && (
        <a className="text-link" href={'#/portfolio?take=' + encodeURIComponent(n.take)}>
          Hear the MIDI take →
        </a>
      )}
    </div>
  );
}
const outcomesOf = {
  agreed: 'Agreed',
  optimistic: 'Too optimistic',
  cautious: 'Too cautious',
  pending: 'Incomplete outcome',
  unrated: 'No prior verdict',
};
const calls = { supported: 'Supported', hold: 'Needs work', open: 'Incomplete' };
export function Comparison({ q }: { q: Plan }) {
  const { settings } = useProgressStore();
  const events = comparisons(q, settings.concert?.reviews ?? []);
  const rated = events.filter((e) => e.result !== 'pending' && e.result !== 'unrated');
  return (
    <details className="mu-info ct-info">
      <summary>Did the prediction hold up? · {rated.length} compared</summary>
      <div className="mu-stack">
        <p>
          At the start of each live event, the app saves its call with that run. Only the
          first live event per day counts. A restart, lost audience or negative assessment
          counts against a positive prediction. A positive result needs the listener and
          specialist.
        </p>
        {rated.length > 0 && (
          <b>
            {rated.filter((e) => e.result === 'agreed').length} agreed ·{' '}
            {rated.filter((e) => e.result === 'optimistic').length} too optimistic ·{' '}
            {rated.filter((e) => e.result === 'cautious').length} too cautious
          </b>
        )}
        {events.map(({ n, f, result, observed }) => (
          <div key={n.ts} className="ct-record">
            <b>
              {date(n.ts)} · {outcomesOf[result]}
            </b>
            <small>
              Before · {calls[f.verdict]} / Event · {calls[observed]}
            </small>
            <p>{f.reason}</p>
          </div>
        ))}
        <small>
          {events.length - rated.length} incomplete or unpredicted. This compares results
          for your own music. It cannot establish how reliable the check is across
          pianists.
        </small>
        <a href={sessionUrl(q.p.key, 'stage')} className="text-link">
          Prepare a live event →
        </a>
      </div>
    </details>
  );
}
export function Evidence({ q }: { q: Plan }) {
  const { settings } = useProgressStore();
  const reviews = settings.concert?.reviews ?? [];
  const runs = q.live.history.filter(publicRun);
  return (
    <>
      <section className="mu-panel">
        <span className="mu-label">Evidence · {date(q.now)}</span>
        <h2>{q.p.title}</h2>
        {q.p.order && (
          <ol>
            {q.p.order.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ol>
        )}
        <b>{q.title}</b>
        <p>{q.reason}</p>
        <p>
          {q.next.action} · {q.next.detail}
        </p>
        {q.gates.map((g) => (
          <div key={g.title} className="ct-record">
            <b>
              {g.title} · {statuses[g.status]}
            </b>
            <p>{g.reason}</p>
          </div>
        ))}
        <small>
          The last {windowDays} calendar days count. Reviews are entered on this device.
          Identity, instruments and attendance are unverified. These are practice
          criteria, not an accreditation.
        </small>
        <button onClick={() => window.print()}>Print report</button>
        <small>
          Includes listener and reviewer comments below. Share only with permission.
        </small>
      </section>
      <h3>Audience history</h3>
      {!runs.length && <p>No group or live performances here yet.</p>}
      {runs.map((n) => {
        const r = reviewFor(n, reviews, q.now);
        return (
          <section key={n.ts} className="mu-panel">
            <span className="mu-label">
              {q.pair.includes(n)
                ? 'Current evidence'
                : current(n.ts, q.now)
                  ? 'Other run'
                  : 'Older than six weeks'}
            </span>
            <Run n={n} />
            {r ? (
              <Assessment r={r} />
            ) : canReview(n, q.now) && q.pair.includes(n) ? (
              <a className="action" href={q.base + '&review=' + n.ts}>
                Ask a reviewer →
              </a>
            ) : (
              <small>No specialist report</small>
            )}
          </section>
        );
      })}
      <h3>Unfamiliar music · All programmes</h3>
      {!q.fresh.log.length && <p>No independent first readings recorded yet.</p>}
      {q.fresh.log.map((r) => (
        <div className="ct-record" key={r.ts}>
          <b>
            {date(r.ts)} · {r.passed ? 'Supported' : 'Revisit'}
          </b>
          <small>
            {r.source} · {r.title}
          </small>
          <p>{r.cue}</p>
        </div>
      ))}
      <a className="text-link" href={q.base}>
        Return to readiness →
      </a>
    </>
  );
}
