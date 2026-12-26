import { useState } from 'react';
import Icon from '../Icon.tsx';
import { choices, currentVisit, handsOff } from '../daily/schedule.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { piece } from '../song/catalog.ts';
import { useProgressStore } from '../store/index.ts';
import { chapters, studies, studio, url, briefs, type Study } from './course.ts';
import { keys, readings, passage, together, writing, type Take } from './music.ts';
import {
  plan,
  projectUrl,
  saveProject,
  skills,
  type Project,
  type State,
  type Work,
} from './plan.ts';
import { Practice } from './Practice.tsx';
import { usePlayer } from './usePlayer.ts';
import { useSave } from './useSave.ts';
import './studio.css';
import { briefs as assignments } from './briefs.ts';
import { professionalUrl } from './professional.ts';
import { DeliveryRoom, Professional, StudioLink } from './Professional.tsx';
import BriefRoom from './BriefRoom.tsx';
import Applications from './Applications.tsx';

function Front({ state, now }: { state?: State; now: number }) {
  const q = plan(state, now);
  const { pending, save, error } = useSave();
  const active = state?.active;
  const saved = q.list
    .filter((x) => !!state?.recordings?.[x.study.id]?.length)
    .sort((a, b) => (b.last?.ts ?? 0) - (a.last?.ts ?? 0));
  const phase = q.next.draft?.phase;
  return (
    <>
      <div className="ms-hero ms-panel">
        <div className="ms-kicker">
          {q.project
            ? 'Repertoire project'
            : phase !== undefined
              ? 'Resume · ' + skills[phase]
              : q.next.due
                ? 'New key · Check what stayed'
                : 'Study ' +
                  (studies.indexOf(q.next.study) + 1) +
                  ' of ' +
                  studies.length}{' '}
          · 10 min
        </div>
        <h1>{q.title}</h1>
        <p>{q.hint}</p>
        <div className="ms-actions">
          <a href={q.href} className="action primary">
            {phase !== undefined
              ? 'Continue'
              : q.project
                ? 'Open project'
                : 'Start study'}{' '}
            <Icon name="arrow" size={16} />
          </a>
          <button
            aria-pressed={!!active}
            disabled={pending}
            onClick={() => void save((s) => ({ ...s, active: !s?.active }))}
          >
            {active ? '✓ In daily practice' : '+ Add to daily practice'}
          </button>
        </div>
        <svg className="ms-waves" viewBox="0 0 360 190" aria-hidden="true">
          {['#8fb4e8', '#b9a3e0', '#f2d093'].map((c, j) => (
            <g key={c}>
              {Array.from({ length: 5 }, (_, i) => (
                <path
                  key={i}
                  d={
                    'M-5 ' +
                    (125 - j * 36 + i * 5) +
                    ' C95 ' +
                    (8 + j * 85 + i * 4) +
                    ' 165 ' +
                    (245 - j * 122 + i * 4) +
                    ' 355 ' +
                    (36 + j * 35 + i * 5)
                  }
                  fill="none"
                  stroke={c}
                  strokeWidth={i === 2 ? 2 : 1}
                  opacity={i === 2 ? 0.87 : 0.23}
                />
              ))}
              <circle cx="355" cy={46 + j * 35} r="4.5" fill={c} />
            </g>
          ))}
        </svg>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="ms-bar">
        <span>
          {q.played} explored · {q.count} transferred
        </span>
        <a className="text-link" href="#/roadmap">
          Your progress →
        </a>
      </div>
      <StudioLink state={state} now={now} />
      <details className="ms-section">
        <summary>How your four skills are developing</summary>
        <p>
          Each bar counts studies where your latest all-MIDI attempt met the goal. Screen
          sketches stay in your listening library.
        </p>
        {skills.map((s, i) => (
          <div key={s} className="ms-stat">
            <strong>{s}</strong>
            <progress value={q.areaCounts[i]} max={q.total} />
            <span>
              {q.areaCounts[i]} / {q.total}
            </span>
            <small>
              {
                [
                  'Transcribe one voice without hints. On a return, match its rhythm at your own pace.',
                  'Explain the harmony or rhythm on the first try.',
                  'Play both interpretations, make the intended timing change and compare them.',
                  'Play live, meet the writing brief and listen back.',
                ][i]
              }
            </small>
          </div>
        ))}
        <p>
          A transfer needs all four on a later day in a different key, with a different
          voice to find. Musical judgement still needs your ears and feedback from other
          musicians.
        </p>
      </details>
      {saved.length > 0 && (
        <details className="ms-section">
          <summary>My listening library · {saved.length}</summary>
          {saved.map(({ study }) => (
            <a className="ms-row" key={study.id} href={studio + '?listen=' + study.id}>
              {study.title}
              <span>Compare →</span>
            </a>
          ))}
        </details>
      )}
      <h2>Four chapters</h2>
      {q.projects.map(({ i, chapter, done, logged }) => (
        <details
          className="ms-section"
          key={chapter.name}
          open={
            q.project
              ? q.project.i === i
              : Math.floor(studies.indexOf(q.next.study) / 4) === i
          }
        >
          <summary>
            {i + 1} · {chapter.name}
            <small>{done} / 4</small>
          </summary>
          {q.list.slice(i * 4, i * 4 + 4).map((x) => (
            <a className="ms-row" key={x.study.id} href={url(x.study)}>
              {x.study.title}
              <span>
                {x.draft
                  ? 'Resume · ' + skills[x.draft.phase]
                  : x.transferred
                    ? '✓ Transferred'
                    : x.due
                      ? 'Try another key'
                      : x.last
                        ? 'Explored'
                        : 'Start'}{' '}
                →
              </span>
            </a>
          ))}
          <a className="ms-row" href={projectUrl(i)}>
            Apply it to a piece <span>{logged ? 'Your notes' : 'Project'} →</span>
          </a>
        </details>
      ))}
      <details className="ms-section">
        <summary>Start with the foundations</summary>
        <p>
          These studies assume you can find notes on the keyboard and follow basic chords.
          Pick one course if you want a refresher.
        </p>
        <div className="ms-actions">
          <a href="#/ear">Ear training</a>
          <a href="#/theory">Theory</a>
          <a href="#/artistry">Independent artistry</a>
          <a href="#/musicality">Musicality</a>
          <a href="#/improv">Improvisation</a>
        </div>
      </details>
    </>
  );
}

function ProjectRoom({
  index,
  rows,
  daily,
}: {
  index: number;
  rows: Project[];
  daily: boolean;
}) {
  const { settings } = useProgressStore();
  const goal = settings.songGoal ?? 'fur-elise';
  const [work, choose] = useState(rows[0]?.work ?? piece(goal).title);
  const [intention, aim] = useState('');
  const [heard, listen] = useState('');
  const [change, revise] = useState('');
  const [listener, ask] = useState(false);
  const [done, complete] = useState(false);
  const { pending, error, save } = useSave();
  const chapter = chapters[index]!;
  return (
    <>
      <div className="ms-panel">
        <div className="ms-kicker">Repertoire project · {index + 1}</div>
        <h1>{chapter.name}</h1>
        {done ? (
          <>
            <p>Reflection saved. Next time, start with the change you chose.</p>
            <a className="action primary" href={daily ? '#/daily' : studio}>
              {daily ? 'Reflect & finish' : 'Back to musicianship'} →
            </a>
          </>
        ) : (
          <>
            <p>{chapter.project}</p>
            <div className="ms-actions">
              <a className="text-link" href={'#/songs?piece=' + goal}>
                Open {piece(goal).title} →
              </a>
              <a className="text-link" href="#/portfolio">
                Performance portfolio →
              </a>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (![work, intention, heard, change].every((v) => v.trim())) return;
                const item = { ts: Date.now(), work, intention, heard, change, listener };
                void save(
                  (s) => saveProject(s, index, item),
                  () => complete(true)
                );
              }}
            >
              <label>
                Piece and passage
                <input
                  value={work}
                  onChange={(e) => choose(e.target.value)}
                  required
                  maxLength={120}
                />
              </label>
              <label>
                What did you want the listener to hear?
                <input
                  value={intention}
                  onChange={(e) => aim(e.target.value)}
                  required
                  maxLength={260}
                />
              </label>
              <label className="ms-check">
                <input
                  type="checkbox"
                  checked={listener}
                  onChange={(e) => ask(e.target.checked)}
                />{' '}
                I had a listener or teacher
              </label>
              <label>
                {listener ? 'What did they hear?' : 'What did you hear on playback?'}
                <input
                  value={heard}
                  onChange={(e) => listen(e.target.value)}
                  required
                  maxLength={260}
                />
              </label>
              <label>
                One thing to change next time
                <input
                  value={change}
                  onChange={(e) => revise(e.target.value)}
                  required
                  maxLength={260}
                />
              </label>
              <button
                type="submit"
                className="primary"
                disabled={
                  pending || ![work, intention, heard, change].every((v) => v.trim())
                }
              >
                Save reflection
              </button>
              <small>
                Personal notes only. This won’t change your independent checks.
              </small>
            </form>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {rows.map((r) => (
        <article className="ms-panel" key={r.ts}>
          <small>
            {new Date(r.ts).toLocaleDateString()} ·{' '}
            {r.listener ? 'Listener feedback' : 'Self-review'}
          </small>
          <h2>{r.work}</h2>
          <p>{r.intention}</p>
          <p>{r.heard}</p>
          <strong>Next · {r.change}</strong>
        </article>
      ))}
    </>
  );
}

function Library({ items, study }: { items: Work[]; study: Study }) {
  const player = usePlayer();
  return (
    <>
      <h1>{study.title}</h1>
      <p>{briefs[study.task]}</p>
      {(player.run || player.busy) && (
        <div className="ms-bar">
          <span role="status">{player.run?.label ?? 'Preparing sound…'}</span>
          <button onClick={player.halt}>Stop</button>
        </div>
      )}
      {player.issue && <p role="alert">{player.issue}</p>}
      {items.map((w) => {
        const p = passage(study, w.key, w.transfer);
        function listen(label: string, take: Take, top = false) {
          return (
            <button
              onClick={() =>
                void player.hear(label, together(top ? writing(p) : p, take))
              }
            >
              ▶ {label}
            </button>
          );
        }
        return (
          <article key={w.ts} className="ms-panel">
            <div className="ms-kicker">
              {new Date(w.ts).toLocaleString()} · {keys[w.key]} ·{' '}
              {[w.echo, w.short, w.sing, w.idea].some((t) => t.screen)
                ? 'Screen included'
                : 'MIDI'}
            </div>
            <h2>
              {w.prefer === 'short'
                ? 'A · ' + readings(study).a
                : 'B · ' + readings(study).b}{' '}
              was your choice
            </h2>
            <div className="ms-actions">
              {listen('A', w.short)}
              {listen('B', w.sing)}
              {w.firstIdea && listen('First sketch', w.firstIdea, true)}
              {listen('My line', w.idea, true)}
            </div>
            <small>
              {w.reflect === 'again'
                ? 'Marked for more practice'
                : 'You heard the intended effect'}
            </small>
          </article>
        );
      })}
      <div className="ms-actions">
        <a className="action primary" href={url(study)}>
          Play this study →
        </a>
        <small>Three latest versions per study · This device</small>
      </div>
    </>
  );
}

export default function Studio({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const now = usePracticeTime();
  const state = s.settings.musicianship;
  const study = studies.find((t) => t.id === query.get('study'));
  const listen = studies.find((t) => t.id === query.get('listen'));
  const index = Number(query.get('project')) - 1;
  const project = !!chapters[index];
  const daily = currentVisit(s.settings.coach, now)?.task.area === 'musicianship';
  const rest =
    choices(s.settings.coach, now).rest || handsOff(s.settings, s.sessions, now);
  const brief = assignments.find((b) => b.id === query.get('brief'));
  const indexOfApplication = Number(query.get('application')) - 1;
  const application = !!chapters[indexOfApplication];
  const pro = !!(brief || application || query.has('professional'));
  const inside = !!(study || listen || project || pro);
  return (
    <section className="ms">
      <div className="ms-bar">
        <a
          className="text-link"
          href={brief || application ? professionalUrl : inside ? studio : '#/path'}
        >
          ← {brief || application ? 'All briefs' : inside ? 'All studies' : 'Path'}
        </a>
        <span>{pro ? 'Professional' : 'Advanced'} musicianship</span>
      </div>
      {application ? (
        <Applications
          index={indexOfApplication}
          daily={daily}
          rest={rest}
          now={now}
          recording={query.get('recording')}
        />
      ) : brief && query.has('take') ? (
        <DeliveryRoom
          state={state}
          b={brief}
          daily={daily}
          ts={Number(query.get('take'))}
        />
      ) : pro && !brief ? (
        <Professional state={state} now={now} />
      ) : study || brief ? (
        rest ? (
          <div className="ms-panel">
            <h1>Rest your hands today</h1>
            <p>Your work will be here when you return.</p>
            <a className="text-link" href={brief ? professionalUrl : studio}>
              Browse listening library →
            </a>
          </div>
        ) : brief ? (
          <BriefRoom state={state} b={brief} now={now} />
        ) : (
          <Practice study={study!} now={now} daily={daily} />
        )
      ) : listen ? (
        <Library study={listen} items={state?.recordings?.[listen.id] ?? []} />
      ) : project ? (
        <ProjectRoom rows={state?.projects?.[index] ?? []} index={index} daily={daily} />
      ) : (
        <Front state={state} now={now} />
      )}
    </section>
  );
}
