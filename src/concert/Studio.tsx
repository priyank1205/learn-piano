import { useState } from 'react';
import Focus from './Focus.tsx';
import { store, useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import Setup from '../live/Setup.tsx';
import { personal, selected, type Project } from '../live/plan.ts';
import { projectUrl } from '../live/path.ts';
import { programme } from '../diploma/plan.ts';
import { readiness, type Plan } from './plan.ts';
import { date, linkTo } from './rubric.ts';
import { Cards, Comparison, Evidence } from './Evidence.tsx';
import { ReviewForm, FirstReading } from './Review.tsx';
import '../musicality/musicality.css';
import '../live/studio.css';
import './concert.css';

function Hall() {
  return (
    <svg className="ct-hall" viewBox="0 0 360 250" aria-hidden="true">
      <defs>
        <linearGradient id="ct-gold" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#fae1aa" />
          <stop offset="1" stopColor="#e8a265" stopOpacity=".04" />
        </linearGradient>
        <radialGradient id="ct-glow">
          <stop stopColor="#ffdda2" stopOpacity=".8" />
          <stop offset="1" stopColor="#edac69" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="180" cy="182" rx="155" ry="40" fill="url(#ct-glow)" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <path
          key={i}
          d="M55 186 V99 Q55 32 180 28 Q305 32 305 99 V186"
          transform={
            'translate(' +
            i * 10 +
            ' ' +
            i * 10 +
            ') scale(' +
            (1 - i / 18) +
            ' ' +
            (1 - i / 19) +
            ')'
          }
          stroke="url(#ct-gold)"
          strokeWidth={i % 4 === 0 ? 2 : 0.8}
          fill="none"
          opacity={0.87 - i * 0.075}
        />
      ))}
      <path d="M161 35L93 180H267L199 35Z" fill="url(#ct-gold)" opacity=".13" />
      <g stroke="#12252a" strokeWidth="3" fill="#102229">
        <path d="M143 140L210 103Q236 97 222 111L153 140 M133 142H224Q238 143 227 154H132Z" />
        <path d="M136 151L138 175M218 152L217 175M183 151L184 170L176 171M111 159V175M127 159V175M107 159H130M165 138L183 123" />
      </g>
      <path
        d="M140 139L211 101Q221 97 226 101M132 140H222M106 157H131"
        fill="none"
        stroke="#ffe9b4"
      />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={'translate(0 ' + i * 18 + ')'}>
          <path
            d="M0 171 Q180 227 360 171"
            fill="#122329"
            stroke="#dfa96c"
            strokeWidth=".7"
          />
          {Array.from({ length: 17 }, (_, j) => (
            <path
              key={j}
              d="M-9 11V2Q-9 -5 0 -5Q9 -5 9 2V11"
              fill="#0f2027"
              stroke="#d9a775"
              strokeOpacity=".5"
              transform={
                'translate(' + (j * 22 + 4) + ' ' + (203 - (j - 8) ** 2 * 0.43) + ')'
              }
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
function Pin({ q }: { q: Plan }) {
  const { settings } = useProgressStore();
  const active = settings.concert?.pinned === q.p.key;
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  async function toggle() {
    wait(true);
    warn('');
    try {
      const live = store.settings.live;
      const projects = live?.projects ?? [];
      await store.writeSettings({
        concert: { ...store.settings.concert, pinned: active ? undefined : q.p.key },
        ...(!active && !projects.some((v) => v.key === q.p.key)
          ? { live: { ...live, projects: [...projects, q.p] } }
          : {}),
      });
    } catch {
      warn('Couldn’t save. Please try again.');
    } finally {
      wait(false);
    }
  }
  return (
    <div className="mu-row mu-between ct-pin">
      <small>
        {error ||
          (active
            ? 'Your next check appears in Practise when due.'
            : 'Show one optional next step in daily practice.')}
      </small>
      <button disabled={busy} aria-pressed={active} onClick={() => void toggle()}>
        {active ? 'Remove from Practise' : 'Add to Practise'}
      </button>
    </div>
  );
}
function Dashboard({ q, edit }: { q: Plan; edit: () => void }) {
  const { p, base } = q;
  return (
    <>
      <div className="mu-row mu-between ct-head">
        <h1>Concert readiness</h1>
        <button onClick={edit}>Change music</button>
      </div>
      <section className="mu-panel ct-stage" data-result={q.verdict}>
        <Hall />
        <span className="mu-label">
          {q.recital ? 'Recital programme' : 'Single work'} · {p.title}
        </span>
        <h2>{q.title}</h2>
        <p>{q.reason}</p>
        <div className="ct-meter">
          <small>
            {q.count} of {q.gates.length} checks supported · Last 6 weeks
          </small>
          <div aria-hidden="true">
            {q.gates.map((g) => (
              <span key={g.title} data-state={g.status} />
            ))}
          </div>
        </div>
      </section>
      <section className="mu-panel ct-next">
        <span className="mu-label">One next step</span>
        <h3>{q.next.action}</h3>
        {q.practised && (
          <blockquote>From your last rehearsal · {q.practised.note}</blockquote>
        )}
        <p>{q.next.detail}</p>
        <div className="mu-row">
          <a className="action primary" href={q.next.href}>
            {q.next.label} →
          </a>
          {q.next.href !== base + '&evidence' && (
            <a className="text-link" href={base + '&evidence'}>
              See evidence
            </a>
          )}
        </div>
      </section>
      <Pin q={q} />
      <div className="mu-row mu-between">
        <h3>What’s been tested</h3>
        <small>{date(q.now)}</small>
      </div>
      <Cards q={q} />
      <Comparison q={q} />
      <details className="mu-info ct-info">
        <summary>How to read this result</summary>
        <div className="mu-stack">
          <p>
            Start with three recovery drills. Then give the same complete performance on
            two separate days for two or more people. Get one listener’s response and one
            separate specialist review each day. Invite a different reviewer for the
            second run. At least one must be a piano teacher.
          </p>
          <p>
            Both reviewers need to hear all six areas securely on a responsive piano with
            pedal and recommend the engagement. A concern stays visible until two newer
            days replace that run. Stronger scores elsewhere can’t cancel it out.
          </p>
          <p>
            Unfamiliar music checks whether your skills travel beyond one practised piece.
            A teacher can assess this without MIDI. Recheck after six weeks or if the
            music changes.
          </p>
          <p>
            Only a full programme with contrasting works and two explicit advanced
            endorsements can earn “Ready for this recital”. Use Change music → My own
            piece or programme to list your works in order.
          </p>
          <p>
            These are the app’s working criteria. Reviewers identify themselves on this
            device. The app can’t verify attendance, credentials or playing conditions.
            Use this report alongside a teacher’s judgement. It awards no qualification.
          </p>
        </div>
      </details>
      <div className="mu-row mu-between">
        <a className="text-link" href={projectUrl(p.key)}>
          Live performance →
        </a>
        <a className="text-link" href="#/diploma?recital">
          Diploma programme →
        </a>
        <a className="text-link" href={base + '&evidence'}>
          Printable report →
        </a>
      </div>
    </>
  );
}
export default function Studio({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const now = usePracticeTime();
  const [editing, edit] = useState(query.has('diploma'));
  const title = 'Diploma · Six-work recital';
  const diploma: Project = {
    key: personal(title),
    title,
    order: programme.map((w) => w.name),
    landmark: 'Start of the second work',
    intention: 'Let each change of character reach the back of the room.',
  };
  const p = query.has('diploma')
    ? (s.settings.live?.projects?.find((v) => v.key === diploma.key) ?? diploma)
    : selected(
        s.settings.live,
        query.get('piece') ?? s.settings.concert?.pinned,
        s.settings.songGoal
      );
  const q = readiness(s.settings, s.sessions, p, now);
  const run = q.live.history.find((n) => n.ts === Number(query.get('review')));
  const child =
    editing ||
    query.has('review') ||
    query.has('fresh') ||
    query.has('evidence') ||
    query.has('focus');
  function close() {
    edit(false);
    if (query.has('diploma')) window.location.hash = '#/diploma?recital';
    window.scrollTo(0, 0);
  }
  return (
    <section className="mu ls ct" data-print={query.has('evidence')}>
      <div className="mu-row mu-between ct-nav">
        {editing ? (
          <button onClick={close}>← Cancel</button>
        ) : (
          <a className="text-link" href={child ? q.base : '#/path'}>
            ← {child ? 'Concert readiness' : 'Path'}
          </a>
        )}
        <span className="mu-label">
          Phase 4 · {child ? 'Concert readiness' : 'Independent review'}
        </span>
      </div>
      {editing ? (
        <Setup p={p} cancel={close} destination={linkTo} />
      ) : query.has('review') ? (
        run ? (
          <ReviewForm q={q} n={run} />
        ) : (
          <p>
            That performance isn’t available here. Choose a saved run for this programme.
          </p>
        )
      ) : query.has('fresh') ? (
        <FirstReading q={q} />
      ) : query.has('focus') ? (
        <Focus q={q} />
      ) : query.has('evidence') ? (
        <Evidence q={q} />
      ) : (
        <Dashboard q={q} edit={() => edit(true)} />
      )}
    </section>
  );
}
