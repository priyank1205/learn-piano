import { useState } from 'react';
import { linkTo } from '../concert/rubric.ts';
import { useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import {
  stepOf,
  rooms,
  projectUrl,
  sessionUrl,
  feelings,
  outcomes,
  heard,
  wholeRun,
  type Step,
} from './path.ts';
import {
  feedback,
  locationOf,
  progress,
  qualifies,
  selected,
  type Entry,
  type Progress,
} from './plan.ts';
import { update } from './save.ts';
import Setup from './Setup.tsx';
import Run from './Run.tsx';
import '../musicality/musicality.css';
import './studio.css';

function Spotlight() {
  return (
    <svg
      className="ls-art"
      viewBox="0 0 390 305"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="stage-ray" x2="0%" y2="100%">
          <stop stopColor="#ffebbc" stopOpacity=".55" />
          <stop offset="1" stopColor="#f4b06e" stopOpacity=".08" />
        </linearGradient>
        <radialGradient id="stage-floor">
          <stop stopColor="#ffc990" stopOpacity=".6" />
          <stop offset=".7" stopColor="#db8052" stopOpacity=".28" />
          <stop offset="1" stopColor="#ec8a69" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="stage-case" x2="0%" y2="100%">
          <stop stopColor="#362334" />
          <stop offset="1" stopColor="#160f1d" />
        </linearGradient>
      </defs>
      <path d="M139 -10H190L349 250H60Z" fill="url(#stage-ray)" />
      <path d="M174 -10H179L317 248H131Z" fill="url(#stage-ray)" opacity=".21" />
      <ellipse cx="210" cy="247" rx="190" ry="38" fill="url(#stage-floor)" />
      <ellipse cx="206" cy="248" rx="110" ry="6" fill="#170d19" opacity=".54" />
      <g stroke="#1a111d" strokeWidth="4" fill="#160f1c" strokeLinejoin="round">
        <path d="M145 187L149 244H153L157 187M285 181L281 243H277L274 181M229 186L234 229H238L239 180" />
        <path d="M176 191L182 221L170 225H187V192M171 228H188" strokeWidth="2" />
        <path d="M157 167L241 112" strokeWidth="3" />
        <path
          d="M138 164L272 90Q281 86 287 91Q296 100 274 114L169 165Z"
          fill="url(#stage-case)"
          strokeWidth="2"
        />
        <path
          d="M128 164H286Q310 164 309 172Q307 189 275 189H134Z"
          fill="url(#stage-case)"
        />
        <path d="M128 180H113V188H138M128 167L120 146H131L143 167" />
        <path d="M69 207H111V213H69ZM75 214L73 244M105 214L108 244" />
      </g>
      <g fill="none" stroke="#efbc84" strokeLinecap="round">
        <path
          d="M137 162L272 88Q281 84 288 89M127 163H284M114 179H131M70 205H110"
          strokeWidth="1.6"
        />
        <path
          d="M134 185H277Q297 185 302 179M155 194L153 217M275 195L277 221M176 226H185"
          opacity=".54"
        />
      </g>
      <g fill="#ffdaa0">
        {[
          [110, 141],
          [200, 75],
          [194, 128],
          [239, 94],
          [164, 102],
          [94, 179],
          [254, 140],
          [77, 204],
          [148, 75],
          [166, 41],
          [285, 151],
          [121, 115],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i % 3 === 0 ? 1.4 : 0.85}
            opacity={i % 2 ? 0.8 : 0.48}
          />
        ))}
      </g>
    </svg>
  );
}
const dateLabel = (ts: number) =>
  new Date(ts).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
function Note({ n }: { n: Entry }) {
  return (
    <div className="mu-note">
      <small>
        {dateLabel(n.ts)} · {rooms[n.step].title} ·{' '}
        {qualifies(n) ? 'Complete' : 'Practice'}
      </small>
      <b>{outcomes[n.outcome]}</b>
      <small>
        {feelings[n.before]}
        {n.after ? ' → ' + feelings[n.after] : ''} ·{' '}
        {n.duration >= 60 && Math.floor(n.duration / 60) + 'm '}
        {n.duration % 60}s
      </small>
      {n.checked !== undefined && (
        <small>MIDI entry · {n.checked ? 'Matched' : 'Different from the score'}</small>
      )}
      {n.note && <p>{n.note}</p>}
      {n.response && (
        <blockquote>
          {n.response.source === 'teacher' ? 'Teacher' : 'Listener'} ·{' '}
          {heard[n.response.heard]}
          <p>{n.response.note}</p>
        </blockquote>
      )}
      {n.take && (
        <a href={'#/portfolio?take=' + encodeURIComponent(n.take)} className="text-link">
          Hear this performance →
        </a>
      )}
    </div>
  );
}
function History({ plan }: { plan: Progress }) {
  if (!plan.history.length) return null;
  const { recent } = plan;
  const keep = recent.filter(
    (n) => n.didTask && n.outcome !== 'restart' && n.outcome !== 'stopped'
  );
  return (
    <details className="mu-info ls-history">
      <summary>My performances &amp; notes · {plan.history.length}</summary>
      {recent.length > 0 && (
        <>
          <h3>
            {keep.length} of {recent.length} recent runs without restarting
          </h3>
          <p>
            {plan.recovered} {plan.recovered === 1 ? 'recovery' : 'recoveries'} across{' '}
            {plan.runs.length} full attempts. Nerves are for reflection only.
          </p>
          <ol>
            {recent.toReversed().map((n) => (
              <li key={n.ts} data-ok={n.didTask}>
                <small>{dateLabel(n.ts)}</small>
                <b>{outcomes[n.outcome]}</b>
              </li>
            ))}
          </ol>
        </>
      )}
      {plan.history.map((n) => (
        <Note n={n} key={n.ts} />
      ))}
    </details>
  );
}
function Dashboard({
  plan,
  edit,
  active,
}: {
  plan: Progress;
  edit: () => void;
  active: boolean;
}) {
  const { p, next, remaining } = plan;
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  async function pin() {
    wait(true);
    warn('');
    try {
      await update(p, undefined, !active);
    } catch {
      warn('Couldn’t save that choice. Please try again.');
    } finally {
      wait(false);
    }
  }
  const date =
    remaining === undefined
      ? undefined
      : remaining === 0
        ? 'Today'
        : remaining === 1
          ? 'Tomorrow'
          : remaining > 0
            ? remaining + ' days to go'
            : 'Past event';
  const groups = [...new Set(plan.checks.map((x) => rooms[x.step].group))];
  return (
    <>
      <div className="mu-row mu-between">
        <h1>Live performance</h1>
        <div className="mu-meter">
          <small>
            {plan.count} of {plan.total} checks · {plan.days} live{' '}
            {plan.days === 1 ? 'day' : 'days'}
          </small>
          <progress
            value={plan.count}
            max={plan.total}
            aria-label="Live performance preparation"
          />
        </div>
      </div>
      <div className="mu-row mu-between ls-scope">
        <div>
          <b>{p.title}</b>
          <small>
            {date
              ? [p.occasion || 'Performance', date].join(' · ')
              : 'Return at ' + locationOf(p)}
          </small>
        </div>
        <button onClick={edit}>Edit plan &amp; piece</button>
      </div>
      <section className="mu-panel ls-hero">
        <Spotlight />
        <span className="mu-label">
          {next
            ? rooms[next].label
            : plan.done
              ? 'Preparation complete'
              : 'Your performance'}
        </span>
        <h2>{plan.title}</h2>
        <p>
          {plan.rest
            ? 'Your note is saved. There’s no need to play another run today.'
            : next
              ? plan.retry && !plan.eventToday
                ? feedback(plan.retry)
                : rooms[next].goal
              : plan.waiting
                ? 'Keep the same work for the second performance on another day.'
                : plan.playedToday && !plan.done
                  ? 'You’ve performed today. Your notes are saved for the next rehearsal.'
                  : 'You’ve finished this preparation. Keep playing for people and try a new setting when you’re ready.'}
        </p>
        <div className="mu-row">
          {next && (
            <a href={sessionUrl(p.key, next)} className="action primary">
              {next === 'stage'
                ? 'Get ready to perform'
                : wholeRun(next)
                  ? 'Prepare my run'
                  : 'Start rehearsal'}{' '}
              →
            </a>
          )}
          {!plan.rest && !plan.playedToday && next !== 'stage' && (
            <a href={sessionUrl(p.key, 'stage')} className="text-link">
              I’m performing today →
            </a>
          )}
        </div>
      </section>
      <div className="mu-row mu-between ls-sub">
        <small>
          {active
            ? 'Your next step appears in Tonight and Practise.'
            : 'Add one optional invitation alongside daily practice.'}
        </small>
        <button aria-pressed={active} disabled={busy} onClick={() => void pin()}>
          {active ? 'Remove from Practise' : 'Add to Practise'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {remaining !== undefined && remaining >= 0 && !plan.playedToday && !plan.rest && (
        <details className="mu-info" open={remaining <= 1}>
          <summary>
            {p.occasion || 'My event'} ·{' '}
            {dateLabel(new Date(p.date + 'T00:00:00').getTime())}
          </summary>
          <p>
            {remaining === 0
              ? 'Check the instrument and page turns. Try your opening and your return once. Leave time to arrive and settle before walking on.'
              : remaining === 1
                ? 'Pack your score and check the venue, time and page turns. Keep the warm-up familiar. Save the complete performance for the occasion.'
                : remaining <= 7
                  ? 'Try one dress rehearsal with your performance shoes, bench and score. Ask a trusted listener to hear the run.'
                  : 'Choose one reliable piece, mark a return point and arrange a quiet run for a friend.'}
          </p>
        </details>
      )}
      <div className="mu-row mu-between">
        <h3>Choose a rehearsal</h3>
        <small>Every step is open</small>
      </div>
      <div className="ls-path">
        {groups.map((group, i) => {
          const checks = plan.checks.filter((x) => rooms[x.step].group === group);
          return (
            <details key={group} open={checks.some((x) => x.step === next)}>
              <summary>
                <span>0{i + 1}</span>
                <b>{group}</b>
                <small>
                  {checks.reduce((a, x) => a + Math.min(x.need, x.days), 0)} /{' '}
                  {checks.reduce((a, x) => a + x.need, 0)}
                </small>
              </summary>
              {checks.map((x) => (
                <a
                  className="ls-line"
                  key={x.step}
                  href={sessionUrl(p.key, x.step)}
                  aria-current={x.step === next ? 'step' : undefined}
                >
                  <span>
                    <b>{rooms[x.step].title}</b>
                    <small>{rooms[x.step].label}</small>
                  </span>
                  <small>
                    {x.waiting
                      ? 'Return another day'
                      : x.step === next
                        ? 'Next'
                        : x.done
                          ? 'Done'
                          : x.need === 2
                            ? x.days + ' / 2 days'
                            : 'Try'}{' '}
                    →
                  </small>
                </a>
              ))}
            </details>
          );
        })}
      </div>
      <History plan={plan} />
      <details className="mu-info">
        <summary>What counts as progress?</summary>
        <p>
          Finish the task you choose. A missed note or a graceful recovery can count. How
          nervous you feel never affects a check.
        </p>
        <p>
          From the first listener onward, invite someone who heard the run to respond on
          this device. For the last check, perform the same work at two real events on
          different days. A home concert counts.
        </p>
        <p>
          These are your reports. Listener identities aren’t verified. Preparation stays
          separate from course grades and diploma results. Concert readiness also needs
          two independent specialist reviews and a fresh reading.
        </p>
      </details>
      <div className="mu-row mu-between">
        <a className="text-link" href="#/ensemble">
          Ensemble playing →
        </a>
        <a className="text-link" href={linkTo(p.key)}>
          Check concert readiness →
        </a>
        <a className="text-link" href="#/portfolio">
          Performance portfolio →
        </a>
      </div>
    </>
  );
}
function Saved({ plan, n }: { plan: Progress; n: Entry }) {
  const success = qualifies(n);
  const again = plan.next;
  return (
    <>
      <section className="mu-panel ls-brief">
        <span className="mu-label">
          {success ? 'Check complete' : 'Practice saved'} · {plan.p.title}
        </span>
        <h2>
          {!success
            ? 'Take one thing with you'
            : plan.done
              ? 'Preparation complete'
              : n.step === 'stage' && plan.waiting
                ? 'One live day in the book'
                : n.outcome === 'recovered' || n.outcome === 'rejoined'
                  ? 'You kept going'
                  : 'You followed through'}
        </h2>
        <p>{feedback(n)}</p>
        {n.step === 'stage' && plan.waiting && (
          <p>Play this work for an audience again on a different day.</p>
        )}
        <div className="mu-row">
          <a className="action primary" href={projectUrl(plan.p.key)}>
            Finish for today
          </a>
          {again && (
            <a
              className="text-link"
              href={sessionUrl(plan.p.key, again) + '&after=' + n.ts}
            >
              {success ? 'Next · ' : ''}
              {rooms[again].title} →
            </a>
          )}
        </div>
      </section>
      <div className="mu-row">
        {(n.step === 'stage' || n.step === 'group') && n.didTask && n.duration > 0 && (
          <a className="action" href={linkTo(n.key) + '&review=' + n.ts}>
            Invite a specialist to review this run →
          </a>
        )}
        <a className="text-link" href={linkTo(n.key)}>
          Check concert readiness →
        </a>
      </div>
      <Note n={n} />
    </>
  );
}

export default function Studio({ query }: { query: URLSearchParams }) {
  const { settings } = useProgressStore();
  const [editing, edit] = useState(false);
  const [ts, set] = useState(0);
  const time = usePracticeTime();
  const p = selected(settings.live, query.get('piece'), settings.songGoal);
  const plan = progress(settings.live, p, Math.max(time, ts));
  const n = plan.history.find((x) => x.ts === ts);
  const step: Step | undefined = stepOf(query.get('step'));
  const open = () => {
    edit(true);
    window.scrollTo(0, 0);
  };
  return (
    <section className="mu ls">
      <div className="mu-row mu-between">
        {editing ? (
          <button className="text-link" onClick={() => edit(false)}>
            ← {step ? 'Back to rehearsal' : 'Live performance'}
          </button>
        ) : (
          <a className="text-link" href={step ? projectUrl(p.key) : '#/path'}>
            ← {step ? 'Live performance' : 'Path'}
          </a>
        )}
        <span className="mu-label">Phase 4 · On stage</span>
      </div>
      {editing ? (
        <Setup
          p={p}
          step={step}
          cancel={() => {
            edit(false);
            window.scrollTo(0, 0);
          }}
        />
      ) : n ? (
        <Saved n={n} plan={plan} />
      ) : step ? (
        <Run
          p={p}
          reminders={plan.reminders}
          step={step}
          edit={open}
          finish={(value) => {
            set(value);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <Dashboard
          plan={plan}
          edit={open}
          active={!!settings.live?.active && settings.live?.current === p.key}
        />
      )}
    </section>
  );
}
