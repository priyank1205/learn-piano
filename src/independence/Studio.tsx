import { useEffect, useRef, useState } from 'react';
import { choices, currentVisit, handsOff } from '../daily/schedule.ts';
import { store, useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { plan as artistryPlan } from '../artistry/plan.ts';
import { validSource } from './sources.ts';
import {
  journalUrl,
  notesClosed,
  phases,
  plan,
  projects,
  selfLed,
  studio,
  update,
  type Action,
  type Project,
  type Send,
} from './plan.ts';
import { Journal, Library } from './Journal.tsx';
import { ChooseScore, Music } from './Music.tsx';
import { MapScore, Section, Whole, Recall, Compare, Close } from './Study.tsx';
import Stage, { External } from './Stage.tsx';
import { stagePlan } from './stage.ts';
import Diagnosis from './Diagnosis.tsx';
import '../artistry/studio.css';
import './studio.css';

type Plan = ReturnType<typeof plan>;

function Score({ p }: { p: Project }) {
  const [open, toggle] = useState(false);
  return (
    <details className="ci-score" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        {p.source.kind === 'work' ? 'View or print the score' : 'My own score'}
      </summary>
      {open && <Music source={p.source} />}
    </details>
  );
}

function Work({
  q,
  now,
  send,
  pending,
}: {
  q: Plan;
  now: number;
  send: Send;
  pending: boolean;
}) {
  const p = q.current!;
  const guided = !p.solo || !!p.helped;
  const props = { p, send, guided };
  switch (q.id) {
    case 'map':
      return <MapScore {...props} />;
    case 'section':
      return <Section {...props} />;
    case 'piece':
      return <Whole {...props} />;
    case 'diagnose': {
      const previous = p.repairs.at(-2);
      return (
        <>
          {!q.diagnosis!.entries.length && previous?.check && (
            <div className="ia-reading">
              <small>Last cold start · Try a different test</small>
              <p>{previous.check.heard}</p>
            </div>
          )}
          <Diagnosis
            entries={q.diagnosis!.entries}
            guided={guided}
            pending={pending}
            send={(event) => send({ type: 'diagnose', event })}
          />
        </>
      );
    }
    case 'recall':
      return <Recall p={p} send={send} now={now} due={q.due!} />;
    case 'compare':
      return <Compare {...props} />;
    case 'stage':
      return (
        <Stage
          entries={p.stage}
          title={p.source.title}
          song={p.source.kind === 'work' ? p.source.id : undefined}
          now={now}
          guided={guided}
          pending={pending}
          send={(event) => send({ type: 'stage', event })}
        />
      );
    case 'finish':
      return <Close p={p} now={now} send={send} />;
  }
}

function Rail({ step }: { step: number }) {
  return (
    <ol className="ci-rail" aria-label="Preparation">
      {phases.map((label, i) => (
        <li
          key={label}
          data-done={i < step}
          aria-current={i === step ? 'step' : undefined}
        >
          {label}
        </li>
      ))}
    </ol>
  );
}

function Stand() {
  return (
    <svg viewBox="0 0 260 204" className="ci-stand" aria-hidden="true">
      <defs>
        <linearGradient id="ci-paper" x1="0" y1="0" x2="0.9" y2="1">
          <stop stopColor="#fff4d9" />
          <stop offset="1" stopColor="#c99964" />
        </linearGradient>
      </defs>
      <g stroke="#ac926d" strokeWidth="2" fill="none">
        <path d="M132 124v78M69 173l64-30 65 30" />
        <ellipse cx="131" cy="117" rx="114" ry="77" opacity=".26" />
        <ellipse cx="131" cy="117" rx="125" ry="90" opacity=".16" />
      </g>
      <g transform="rotate(-6 130 106)" fill="url(#ci-paper)">
        <path d="M132 52Q91 25 49 32L41 135Q95 129 130 151Z" />
        <path d="M136 52Q171 31 216 41L222 145Q170 129 134 151Z" />
        <g fill="none" stroke="#452f22" strokeWidth="1.4" opacity=".62">
          {[0, 1, 2].map((j) => (
            <g key={j} transform={'translate(0 ' + j * 26 + ')'}>
              {[0, 1, 2, 3, 4].map((i) => (
                <path
                  key={i}
                  d={'M60 ' + (53 + i * 3) + 'q27 -3 57 10m31 1q27 -12 57 -4'}
                />
              ))}
            </g>
          ))}
        </g>
        <path d="M30 133l206 11v7L30 140Z" fill="#c69660" />
      </g>
    </svg>
  );
}

function Intro({ q, open }: { q: Plan; open: () => void }) {
  return (
    <>
      <div className="ci-intro ia-stack">
        <div className="ia-kicker">Concert-level independence</div>
        <h1>{q.latest ? 'Try a different score' : 'From first read to concert'}</h1>
        <p>
          {q.latest
            ? 'Take a new piece away and find out whether your method travels.'
            : 'Learn an unfamiliar piece, test your own fixes and rehearse for an audience. Take the score away between visits.'}
        </p>
        <button className="primary" onClick={open}>
          Choose a piece →
        </button>
        <small>Start with 10 minutes · Continue over several days</small>
      </div>
      <Stand />
    </>
  );
}

export default function Studio({ query }: { query: URLSearchParams }) {
  const { settings, sessions } = useProgressStore();
  const clock = usePracticeTime();
  const [stamp, saved] = useState(0);
  const now = Math.max(clock, stamp);
  const state = settings.independence;
  const q = plan(state, now);
  const p = q.current;
  const view = query.has('journal');
  const selected = view
    ? projects(state).find((x) => x.started === Number(query.get('journal')))
    : undefined;
  const closed = selected?.close;
  const blind = selected && notesClosed(selected);
  const daily = currentVisit(settings.coach, now)?.task.area === 'independence';
  const rest = choices(settings.coach, now).rest || handsOff(settings, sessions, now);
  const [choosing, choose] = useState(false);
  const [solo, setSolo] = useState(
    () => !!q.latest || artistryPlan(settings.independent, now).count >= 4
  );
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const lock = useRef(false);
  const main = useRef<HTMLDivElement>(null);
  const active = !view && !rest;
  const home = active && !p && !choosing;
  const hide = q.id === 'recall';
  const stepKey = [
    p?.started,
    p?.trials.length,
    p?.stage.length,
    p?.repairs.length,
    q.diagnosis?.entries.length,
    q.id,
    q.substep,
    q.ready,
    choosing,
  ].join('/');
  useEffect(() => {
    const h = main.current?.querySelector('h1');
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
      if (h.getBoundingClientRect().top < 0)
        main.current?.scrollIntoView({ block: 'start' });
    }
  }, [stepKey]);
  async function save(a: Action | 'toggle') {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    fail('');
    try {
      const ts = Date.now();
      const before = store.settings.independence;
      if (
        a !== 'toggle' &&
        a.type === 'start' &&
        !validSource(a.source, store.settings, store.sessions, ts)
      ) {
        fail('This score is already in your history. Pick a different one.');
        return;
      }
      if (
        a !== 'toggle' &&
        (before?.current?.started !== p?.started ||
          before?.current?.updated !== p?.updated)
      ) {
        fail('The project changed. Reopen it to see the latest step.');
        return;
      }
      const after =
        a === 'toggle' ? { ...before, active: !before?.active } : update(before, a, ts);
      await store.writeSettings({ independence: after });
      saved(ts);
      if (a !== 'toggle') {
        choose(false);
        if (a.type === 'finish') location.hash = journalUrl(p!.started);
      }
    } catch {
      fail(
        'Couldn’t save this step. Check your device time and storage, then try again.'
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const send: Send = (a) => void save(a);
  const action = () => {
    if (q.resume) send({ type: 'resume', started: q.resume.started });
    else choose(true);
  };
  return (
    <section className="ia ci">
      <div className="ia-row">
        <a href={view ? studio : '#/path'}>← {view ? 'Independence' : 'Path'}</a>
        {daily ? (
          <a href="#/daily">Reflect & finish →</a>
        ) : (
          <span>
            {view
              ? 'Rehearsal journal'
              : home
                ? 'Your studio'
                : 'Concert-level independence'}
          </span>
        )}
      </div>
      {active && p && <Rail step={q.phase} />}
      <div
        ref={main}
        className={
          'ia-card ia-panel ci-panel ia-stack' + (home && !q.resume ? ' ci-cover' : '')
        }
      >
        {view ? (
          selected ? (
            <>
              <div className="ia-kicker">
                {closed
                  ? closed.performed
                    ? 'Audience performance'
                    : 'Private mock concert'
                  : 'Work in progress'}
              </div>
              <h1>{selected.source.title}</h1>
              {closed && (
                <>
                  <blockquote>{closed.lesson}</blockquote>
                  <small>
                    {selfLed(selected) ? 'Self-directed' : 'With support'} · Your own
                    report. Concert readiness is reviewed separately.
                  </small>
                  <div className="ia-buttons">
                    <a className="action primary" href={daily ? '#/daily' : studio}>
                      {daily ? 'Reflect & finish' : 'Back to the studio'} →
                    </a>
                  </div>
                  <External
                    q={stagePlan(selected.stage, selected.source.title, now)}
                    song={
                      selected.source.kind === 'work' ? selected.source.id : undefined
                    }
                  />
                </>
              )}
              {blind ? (
                <p>Leave your notes closed until you log your cold start.</p>
              ) : (
                <Journal p={selected} />
              )}
              {!closed && <a href={studio}>Continue in the studio →</a>}
            </>
          ) : (
            <>
              <h1>Project unavailable</h1>
              <a href={studio}>Return to the studio →</a>
            </>
          )
        ) : rest ? (
          <>
            <h1>Rest your hands today</h1>
            <p>Keep this visit for listening or reading. Your place is saved.</p>
            {p && !hide && <Journal p={p} />}
          </>
        ) : p ? (
          <>
            <div className="ia-row">
              <strong className="ia-piece">{p.source.title}</strong>
              <small>
                {p.solo && !p.helped ? 'Score only' : 'With guidance'} ·{' '}
                {busy ? 'Saving…' : 'Saved locally'}
              </small>
            </div>
            <Score p={p} />
            <h1>{q.title}</h1>
            <fieldset disabled={busy} className="ia-stack" key={stepKey} aria-busy={busy}>
              <Work q={q} now={now} send={send} pending={busy} />
            </fieldset>
            {!q.ready && (
              <a className="action primary" href={daily ? '#/daily' : '#/path'}>
                {daily ? 'Reflect & finish' : 'Finish for today'} →
              </a>
            )}
          </>
        ) : choosing ? (
          <>
            <div className="ia-kicker">New project</div>
            <h1>Choose an unfamiliar piece</h1>
            <div className="ia-tabs" role="group" aria-label="Guidance">
              <button disabled={busy} aria-pressed={!solo} onClick={() => setSolo(false)}>
                With guidance
              </button>
              <button disabled={busy} aria-pressed={solo} onClick={() => setSolo(true)}>
                Score only
              </button>
            </div>
            <small>
              {solo
                ? 'Study away from the app. Log your decisions afterwards. You can turn help on at any time.'
                : 'Use optional examples while you build your method. On your next piece, try score only.'}
            </small>
            <fieldset disabled={busy}>
              <ChooseScore
                now={now}
                pending={busy}
                choose={(source) => send({ type: 'start', source, solo })}
              />
            </fieldset>
            <button className="ia-quiet" disabled={busy} onClick={() => choose(false)}>
              Back
            </button>
          </>
        ) : q.resume ? (
          <>
            <div className="ia-kicker">Set aside</div>
            <h1>{q.resume.source.title}</h1>
            <div className="ia-buttons">
              <button disabled={busy} className="primary" onClick={action}>
                Resume →
              </button>
              <button onClick={() => choose(true)}>Choose another piece</button>
            </div>
          </>
        ) : (
          <Intro q={q} open={action} />
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {!view && p && active && (
        <>
          {!hide && (
            <details className="ia-drawer">
              <summary>View or download my notes</summary>
              <Journal p={p} />
            </details>
          )}
          <div className="ia-row">
            {p.solo && !p.helped && !hide && !['compare', 'finish'].includes(q.id) && (
              <details>
                <summary>Need guidance?</summary>
                <p>
                  Bring back examples and coaching. This project will be marked as
                  supported.
                </p>
                <button disabled={busy} onClick={() => send({ type: 'hints' })}>
                  Turn on guidance
                </button>
              </details>
            )}
            <details>
              <summary>Switch score</summary>
              <p>Keep this project and return to it from the studio.</p>
              <button disabled={busy} onClick={() => send({ type: 'park' })}>
                Set aside
              </button>
            </details>
          </div>
        </>
      )}
      {!view && !choosing && !rest && (
        <div className="ia-row">
          {q.history.length > 0 && (
            <small>
              {q.history.length} completed · {q.solo.length} self-directed ·{' '}
              {q.performed.length} for an audience
            </small>
          )}
          <button
            disabled={busy}
            aria-pressed={!!state?.active}
            onClick={() => void save('toggle')}
          >
            {state?.active ? '✓ In daily practice' : '+ Add to daily practice'}
          </button>
        </div>
      )}
      {home && (
        <>
          {!!state?.parked?.length && (
            <details className="ia-drawer">
              <summary>Set aside · {state.parked.length}</summary>
              {state.parked.map((x) => (
                <div key={x.started} className="ia-row">
                  <strong>{x.source.title}</strong>
                  <button
                    disabled={busy}
                    onClick={() => send({ type: 'resume', started: x.started })}
                  >
                    Resume
                  </button>
                </div>
              ))}
            </details>
          )}
          <details className="ia-drawer">
            <summary>How to work without the app</summary>
            <ol>
              <li>
                Make your own plan for one unfamiliar piece. Print the music or bring your
                own edition.
              </li>
              <li>
                Test one likely cause at a time. Check the repair in the music and on
                another day.
              </li>
              <li>
                Plan your programme. Try two dress runs on different days before you
                choose the occasion.
              </li>
              <li>
                Perform for people or hold a private mock. Then try another piece with the
                prompts off.
              </li>
            </ol>
            <p>
              These are your observations. They don’t award grades or prove concert
              readiness.
            </p>
            <a href="#/artistry">
              Prefer to start with a short study? Try independent artistry →
            </a>
          </details>
        </>
      )}
      {!view && (!p || rest) && !choosing && <Library history={q.history} />}
    </section>
  );
}
