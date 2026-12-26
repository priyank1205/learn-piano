import { chapters, studio, url } from './course.ts';
import { briefs, type Brief } from './briefs.ts';
import { contrast, keys, model, readings, together } from './music.ts';
import {
  briefUrl,
  material,
  professionalPlan,
  professionalUrl,
  stages,
  step,
  versionUrl,
} from './professional.ts';
import type { State } from './plan.ts';
import { useSave } from './useSave.ts';
import { usePlayer, type Player } from './usePlayer.ts';
import './professional.css';

export function StudioLink({ state, now }: { state?: State; now: number }) {
  const q = professionalPlan(state, now);
  return (
    <a className="ms-row ms-section ms-pro-link" href={professionalUrl}>
      <strong>Professional musicianship</strong>
      <span>{q.selected ? q.title : 'Try a changing brief'} →</span>
    </a>
  );
}

export function Professional({ state, now }: { state?: State; now: number }) {
  const q = professionalPlan(state, now);
  const { save, pending, error } = useSave();
  const daily = !!state?.active && q.selected;
  const chosen = q.project ? q.project.i : q.next?.brief.chapter;
  const versions = briefs
    .flatMap((b) => (state?.professional?.versions?.[b.id] ?? []).map((w) => ({ b, w })))
    .sort((a, b) => b.w.ts - a.w.ts);
  return (
    <>
      <div className="ms-panel ms-pro-hero">
        <div className="ms-kicker">
          {q.project
            ? 'Repertoire project'
            : q.next?.draft
              ? 'Resume · ' + stages[step(q.next.draft)]
              : q.next?.due
                ? 'Return in a new key'
                : 'Studio brief · 10 min'}
        </div>
        <h1>{q.title}</h1>
        <p>{q.cue}</p>
        {!q.explored && !q.project && !q.next?.draft && (
          <small>
            Hear the score. Try two readings. Adapt to a new request, then write your own
            line.
          </small>
        )}
        <div className="ms-actions">
          {q.href && (
            <a className="action primary" href={q.href}>
              {q.project
                ? 'Open project'
                : q.next?.draft
                  ? 'Continue'
                  : q.next?.due
                    ? 'Try the return'
                    : 'Start brief'}{' '}
              →
            </a>
          )}
          <button
            aria-pressed={daily}
            disabled={pending}
            onClick={() =>
              void save((s) => ({
                ...s,
                active: true,
                professional: { ...s?.professional, selected: !daily },
              }))
            }
          >
            {daily ? '✓ Prioritised in daily practice' : 'Prioritise in daily practice'}
          </button>
        </div>
        {daily && (
          <small>
            Turn this off to prioritise guided studies.{' '}
            <a href={studio}>Manage daily practice →</a>
          </small>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="ms-bar">
        <span>
          {q.explored} of {q.list.length} explored · {q.count} independent
        </span>
        <span>
          {q.completed} of {q.applications.length} projects revised
        </span>
      </div>
      <details className="ms-section">
        <summary>What counts as independent?</summary>
        <p>
          Use the screen for practice. After one complete MIDI run, return on a later day
          for the other passage in a different key. Complete these four checks together on
          MIDI.
        </p>
        {stages.map((stage, i) => {
          const met = q.list.filter((x) => x.last?.checks[i]).length;
          return (
            <div className="ms-stat" key={stage}>
              <strong>{stage}</strong>
              <progress aria-label={stage} value={met} max={briefs.length} />
              <span>
                {met} / {briefs.length}
              </span>
              <small>
                {
                  [
                    'Explain the music on your first try.',
                    'Change the timing by at least 15 percentage points. Compare both readings and explain your choice.',
                    'Keep the rhythm and pitches intact on the first complete take without revealing the line.',
                    'Answer live on the changes without a hint, meet the brief and listen back. Revise until it works.',
                  ][i]
                }
              </small>
            </div>
          );
        })}
        <p>
          Bars show the latest run of each brief. Independent checks stay in your record.
          The app can measure notes and timing. Ask another musician how well your choices
          communicate.
        </p>
      </details>
      {!!versions.length && (
        <details className="ms-section">
          <summary>Your recordings · {versions.length}</summary>
          <small>Three latest versions per brief on this device.</small>
          {versions.map(({ b, w }) => (
            <a className="ms-row" key={b.id + w.ts} href={versionUrl(b, w.ts)}>
              {b.title} · {keys[w.key]}
              <span>{new Date(w.ts).toLocaleString()} →</span>
            </a>
          ))}
        </details>
      )}
      <h2>Studio briefs</h2>
      {q.applications.map((a) => (
        <details className="ms-section" key={a.i} open={chosen === a.i}>
          <summary>
            {a.i + 1} · {chapters[a.i]!.name}
          </summary>
          {q.list
            .filter((x) => x.brief.chapter === a.i)
            .map((x) => (
              <a className="ms-row" key={x.brief.id} href={briefUrl(x.brief)}>
                {x.brief.title}
                <span>
                  {x.draft
                    ? 'Resume · ' + stages[step(x.draft)]
                    : x.passed
                      ? '✓ Independent'
                      : x.due
                        ? 'Try in a new key'
                        : x.last
                          ? 'Practise again'
                          : 'Start'}{' '}
                  →
                </span>
              </a>
            ))}
          <a className="ms-row" href={a.href}>
            In a piece · {a.title}
            <span>
              {a.needsListener
                ? 'Invite a listener'
                : a.done
                  ? '✓ Revised'
                  : a.waiting
                    ? 'Return another day'
                    : a.started
                      ? 'Continue'
                      : 'Start project'}{' '}
              →
            </span>
          </a>
        </details>
      ))}
      <a className="text-link" href="#/independence">
        Prepare an unfamiliar score for concert →
      </a>
      <a className="text-link" href={studio}>
        Prefer more guidance? Explore the 16 studies →
      </a>
    </>
  );
}

export function Playback({ player }: { player: Player }) {
  return (
    <>
      {(player.busy || (player.run && !player.run.line)) && (
        <div className="ms-bar ms-transport">
          <span role="status">{player.run?.label ?? 'Preparing sound…'}</span>
          <button onClick={player.halt}>Stop</button>
        </div>
      )}
      {player.issue && <p role="alert">{player.issue}</p>}
    </>
  );
}

export function DeliveryRoom({
  state,
  b,
  ts,
  daily,
}: {
  state?: State;
  b: Brief;
  ts: number;
  daily: boolean;
}) {
  const player = usePlayer();
  const w = state?.professional?.versions?.[b.id]?.find((w) => w.ts === ts);
  const r = state?.professional?.results?.[b.id]?.find((w) => w.ts === ts);
  if (!w || !r)
    return (
      <div className="ms-panel">
        <h1>Recording unavailable</h1>
        <p>Only the latest three versions of each brief stay on this device.</p>
        <a href={professionalUrl}>Back to the studio →</a>
      </div>
    );
  const p = material(w);
  const style = readings(p.reading.study);
  const comparison = contrast(p.reading, w.short, w.sing);
  const focus = r.focus;
  const play = (label: string, notes: ReturnType<typeof together>) => (
    <button disabled={player.busy} onClick={() => void player.hear(label, notes)}>
      ▶ {label}
    </button>
  );
  return (
    <>
      <article className="ms-panel ms-pro-hero">
        <div className="ms-kicker">
          {r.independent ? 'Independent check passed' : 'Practice saved'} ·{' '}
          {r.midi ? 'MIDI' : 'Screen included'} · {keys[r.key]}
        </div>
        <h1>{b.title}</h1>
        <div className="ms-slots">
          {stages.map((name, i) => (
            <span key={name} data-past={r.checks[i]}>
              {name}
              <small>{r.checks[i] ? 'Met' : 'Practice'}</small>
            </span>
          ))}
        </div>
        <strong>{focus >= 0 ? 'Next · ' + stages[focus] : 'Your next step'}</strong>
        <p>{r.cue}</p>
        {focus >= 0 && (
          <div className="ms-actions">
            {focus === 0 && play('Follow the line', model(p.source, 'solo', 56))}
            {focus === 1 &&
              play('Hear ' + style.b.toLowerCase(), model(p.reading, 'sing', 56))}
            {focus === 2 && play('Hear the change slowly', model(p.adapted, 'solo', 56))}
            {focus === 3 && play('Sing with the backing', model(p.writing, 'bed', 56))}
          </div>
        )}
        <Playback player={player} />
        {!r.midi && (
          <small>
            Use MIDI for the whole brief to start an independent check on a later day.
          </small>
        )}
        <div className="ms-actions">
          <a className="action primary" href={daily ? '#/daily' : professionalUrl}>
            {daily ? 'Reflect & finish' : 'Back to the studio'} →
          </a>
          {focus >= 0 && <a href={url(p.source.study)}>Guided study →</a>}
        </div>
      </article>
      <article className="ms-panel">
        <div className="ms-kicker">
          Your decisions · {new Date(w.ts).toLocaleString()}
        </div>
        <h2>{w.prefer === 'short' ? style.a : style.b}</h2>
        <p>{w.why}</p>
        <div className="ms-actions">
          {play('A · ' + style.a, together(p.reading, w.short))}
          {play('B · ' + style.b, together(p.reading, w.sing))}
        </div>
        <small>
          {style.metric} · {comparison.a}% → {comparison.b}%
        </small>
        <p>{p.adapt}</p>
        <div className="ms-actions">
          {play('Adaptation', together(p.adapted, w.adapted))}
        </div>
        <p>{p.create}</p>
        <div className="ms-actions">
          {w.firstIdea && play('First idea', together(p.writing, w.firstIdea))}
          {play('My line', together(p.writing, w.idea))}
        </div>
        <small>
          {w.reflect === 'clear'
            ? 'You heard the intended effect.'
            : 'You marked this for revision.'}
        </small>
      </article>
    </>
  );
}
