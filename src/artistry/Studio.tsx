import { useEffect, useRef, useState } from 'react';
import { choices, handsOff } from '../daily/schedule.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { store, useProgressStore } from '../store/index.ts';
import { assisted, path, plan, stepOf, update, type Send } from './plan.ts';
import { Picker, Score } from './Score.tsx';
import { Session } from './Project.tsx';
import { Journal } from './Journal.tsx';
import './studio.css';

function Signature() {
  return (
    <svg className="ia-signature" viewBox="0 0 320 166" aria-hidden="true">
      <g fill="none" stroke="currentColor">
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={'M 5 ' + (62 + i * 12) + ' h310'} opacity=".22" />
        ))}
        <path
          d="M 8 112 Q 60 93 95 68 C 145 30 176 -8 151 10 C 118 34 70 175 103 148 S 183 26 168 72 S 124 153 181 96 S 184 100 212 92 Q 259 72 318 58"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path d="M62 141 Q149 95 298 84" opacity=".72" />
      </g>
    </svg>
  );
}

export default function Studio() {
  const { settings, sessions } = useProgressStore();
  const state = settings.independent;
  const clock = usePracticeTime();
  const [saved, setSaved] = useState(0);
  const now = Math.max(clock, saved);
  const q = plan(state, now);
  const p = q.current;
  const [pending, set] = useState(false);
  const [error, fail] = useState('');
  const [done, finish] = useState(false);
  const [choosing, choose] = useState(false);
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const rest = choices(settings.coach, now).rest || handsOff(settings, sessions, now);
  const stage = path[q.stage]!;
  const title = rest
    ? 'Rest your hands today'
    : p
      ? q.title
      : done
        ? 'A decision worth keeping'
        : choosing
          ? q.title
          : q.count === q.total
            ? 'Keep exploring'
            : stage.name;
  useEffect(() => {
    if (heading.current) {
      heading.current.focus({ preventScroll: true });
      heading.current.scrollIntoView({ block: 'nearest' });
    }
  }, [title]);
  async function save(action: Parameters<Send>[0] | 'toggle') {
    if (lock.current) return;
    lock.current = true;
    set(true);
    fail('');
    const ts = Date.now();
    try {
      const before = store.settings.independent;
      const after =
        action === 'toggle'
          ? { ...before, active: !before?.active }
          : update(before, action, ts);
      await store.writeSettings({ independent: after });
      setSaved(ts);
      if (action !== 'toggle') {
        choose(false);
        finish(action.type === 'reflect' && !after.current);
      }
    } catch {
      fail(
        'Couldn’t save this step. Check your device time and storage, then try again.'
      );
    } finally {
      lock.current = false;
      set(false);
    }
  }
  const send: Send = (action) => void save(action);
  const hidden =
    q.step === 'listen' || q.step === 'return' || q.step === 'wait' || !!p?.check;
  const home = !p && !choosing && !done;
  return (
    <section className="ia">
      <div className="ia-row">
        <a href="#/path">← Path</a>
        <span>Independent artistry</span>
      </div>
      <fieldset
        className={'ia-card' + (home && !rest ? ' ia-home' : '')}
        disabled={pending}
        aria-busy={pending}
      >
        <div className="ia-stack">
          <div className="ia-kicker">
            {done
              ? 'Voice journal'
              : (q.count === q.total
                  ? 'Open practice'
                  : 'Project ' + (q.stage + 1) + ' of ' + q.total) +
                (p ? ' · ' + stage.name : ' · At your own pace')}
          </div>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          {rest ? (
            <p>
              Your music is saved for another day. You can still listen to past readings
              in your journal.
            </p>
          ) : p ? (
            <div className="ia-stack" key={p.started}>
              {p.source.kind === 'paper' || (hidden && q.step !== 'return') ? (
                <strong className="ia-piece">{p.source.title}</strong>
              ) : (
                <Score
                  source={p.source}
                  bars={
                    ['map', 'first', 'contrast', 'second'].includes(q.step)
                      ? p.bars
                      : undefined
                  }
                  send={q.step === 'map' ? send : undefined}
                />
              )}
              <Session key={q.step} project={p} send={send} now={now} latest={q.latest} />
            </div>
          ) : done ? (
            <>
              <p>{q.latest?.source.title} · Run saved</p>
              {q.latest && assisted(q.latest) && (
                <p>
                  You used guidance while learning this one. Try a new score on your own
                  for the final project.
                </p>
              )}
              <blockquote>{q.latest?.returns?.[0]?.change}</blockquote>
              <button className="primary" onClick={() => finish(false)}>
                {q.count === q.total
                  ? 'Keep exploring'
                  : q.latest && assisted(q.latest)
                    ? 'Choose a new piece'
                    : 'Next project'}
              </button>
            </>
          ) : choosing ? (
            <>
              {q.whole && (
                <p>
                  Choose a whole piece or movement. Work without a model performance or
                  step-by-step lessons.
                </p>
              )}
              <Picker whole={q.whole} now={now} send={send} />
              <button className="ia-quiet" onClick={() => choose(false)}>
                Back
              </button>
            </>
          ) : (
            <>
              <p>{stage.aim}</p>
              {q.latest && (
                <div className="ia-carry">
                  <small>In your own words · Next time</small>
                  <blockquote>{q.latest.returns?.[0]?.change}</blockquote>
                </div>
              )}
              <button className="primary" onClick={() => choose(true)}>
                Choose a score <span aria-hidden="true">→</span>
              </button>
              <small>
                {q.whole ? 'A whole piece' : 'One phrase at a time'} · Return on a
                different day
              </small>
              <Signature />
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </fieldset>
      {p ? (
        <div className="ia-row">
          <small>{pending ? 'Saving…' : 'Steps save here as you finish them.'}</small>
          <details>
            <summary>Switch score</summary>
            <div className="ia-stack">
              <p>
                Keep this project and its saved steps. You can return from the studio.
              </p>
              <button disabled={pending} onClick={() => send({ type: 'park' })}>
                Set aside & choose another
              </button>
            </div>
          </details>
        </div>
      ) : (
        <div className="ia-row">
          <small>
            {q.count} of {q.total} projects · Self-assessed
          </small>
          <button
            disabled={pending}
            aria-pressed={!!state?.active}
            onClick={() => void save('toggle')}
          >
            {state?.active ? '✓ In daily practice' : '+ Add to daily practice'}
          </button>
        </div>
      )}
      {!p && !rest && !!state?.parked?.length && (
        <details className="ia-drawer">
          <summary>Set aside · {state.parked.length}</summary>
          <div className="ia-stack">
            {state.parked.map((x) => (
              <button
                key={x.started}
                onClick={() => send({ type: 'resume', started: x.started })}
                disabled={pending}
              >
                Resume · {x.source.title} ·{' '}
                {stepOf(x, now) === 'wait' ? 'Waiting' : path[x.stage]!.name}
              </button>
            ))}
          </div>
        </details>
      )}
      {!p && (
        <details className="ia-drawer">
          <summary>How the prompts fade</summary>
          <ol>
            {path.map((part, i) => (
              <li key={i}>
                <strong>
                  {i < q.count ? '✓ ' : ''}
                  {part.name}
                </strong>
                <p>{part.aim}</p>
              </li>
            ))}
          </ol>
          <p>
            You decide what worked. These projects record your own judgement separately
            from piano grades and concert readiness.
          </p>
          <a href="#/musicianship">Practise with guided examples →</a>
        </details>
      )}
      {(!p || rest) && <Journal history={q.history} />}
      {!p && (
        <a className="ia-drawer" href="#/independence">
          From unfamiliar score to concert · Work independently →
        </a>
      )}
    </section>
  );
}
