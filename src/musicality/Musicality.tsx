import { lazy, useState, useMemo } from 'react';
import { store, useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { piece } from '../song/catalog.ts';
import { barLabel } from '../song/course/music.ts';
import Icon from '../Icon.tsx';
import {
  lessons,
  disciplines,
  stages,
  url,
  byId,
  projectFor,
  type Lesson,
} from './course.ts';
import { musicalityPlan, versionId } from './plan.ts';
import Artistry from './Artistry.tsx';
import Piece from './Piece.tsx';
import AtPiano from './AtPiano.tsx';
import Session from './Session.tsx';
import './musicality.css';

const Expression = lazy(() => import('../expression/Studio.tsx'));
type Plan = ReturnType<typeof musicalityPlan>;
function Course({ plan }: { plan: Plan }) {
  const [filter, set] = useState('All');
  return (
    <>
      <div className="mu-row mu-picks">
        {['All', ...disciplines].map((s) => (
          <button key={s} aria-pressed={s === filter} onClick={() => set(s)}>
            {s}
          </button>
        ))}
      </div>
      <p>
        Choose any study. Each has a listening check and a separate task on a real piano.
      </p>
      {filter === 'All' && plan.piano > 0 && plan.pianoNext && (
        <a className="mu-apply" href={url(plan.pianoNext.lesson) + '&piano'}>
          <Icon name="piano" />
          <span>
            <b>At the piano · {plan.pianoNext.lesson.title}</b>
            <small>
              {plan.pianoNext.reviews[0]?.clear === false
                ? plan.pianoNext.reviews[0].text
                : plan.pianoNext.pianoDays
                  ? 'Try this again on a fresh day.'
                  : 'Take the sound you heard to an instrument.'}
            </small>
          </span>
          <Icon name="arrow" />
        </a>
      )}
      {stages.map(([title, goal], stage) => {
        const rows = plan.progress.filter(
          (p) =>
            p.lesson.stage === stage && (filter === 'All' || p.lesson.skill === filter)
        );
        return (
          <details
            className="mu-info mu-stage"
            key={stage}
            open={filter !== 'All' || stage === plan.next.lesson.stage}
          >
            <summary>
              <span>
                {stage + 1} · {title}
              </span>
              <small>
                {rows.filter((p) => p.done).length} / {rows.length} heard
              </small>
            </summary>
            <p>{goal}</p>
            {rows.map(({ lesson: l, last, done, days, due, retry, reviews }) => (
              <a key={l.id} href={url(l)}>
                <span>
                  <small>{l.skill}</small>
                  <b>{l.title}</b>
                </span>
                <small>
                  {reviews.length
                    ? reviews[0]?.clear
                      ? 'Piano note · '
                      : 'Retry on piano · '
                    : ''}
                  {retry
                    ? 'Revisit'
                    : due >= 0
                      ? 'Review'
                      : done
                        ? days > 1
                          ? days + ' days'
                          : 'Checked'
                        : last
                          ? 'Explored'
                          : l === plan.next.lesson
                            ? 'Next'
                            : 'Open'}
                </small>
                <Icon name="arrow" size={16} />
              </a>
            ))}
          </details>
        );
      })}
      <section className="mu-panel">
        <span className="mu-label">After the studies</span>
        <h3>Prepare a performance</h3>
        <p>
          Choose a lyrical piece and a contrasting fast one. Mark a dynamic high point, a
          breath, a lead voice and a pedal change in each. Record a complete take on two
          different days. Ask a teacher which decisions carry into the room.
        </p>
        <a className="text-link" href="#/portfolio">
          Performance portfolio <Icon name="arrow" size={15} />
        </a>
      </section>
    </>
  );
}
function Apply({ l }: { l: Lesson }) {
  const p = projectFor(l.id)!;
  return (
    <a className="mu-apply" href={'#/portfolio?musicality=' + l.id}>
      <Icon name="song" size={22} />
      <span>
        <b>
          Try it in {piece(p.selection.song).title} · {barLabel(p.selection)}
        </b>
        <small>{p.goal}</small>
      </span>
      <Icon name="arrow" size={17} />
    </a>
  );
}

function Practice({
  initial,
  plan,
  piano,
  refresh,
}: {
  initial: Lesson;
  plan: Plan;
  piano: boolean;
  refresh: (ts: number) => void;
}) {
  const [l] = useState(initial);
  const [run, reset] = useState(0);
  const { settings } = useProgressStore();
  const p = plan.progress[l.index]!;
  const [error, fail] = useState('');
  const s = settings.musicality;
  async function preference(value: string) {
    fail('');
    try {
      await store.writeSettings({
        musicality: { ...s, daily: value === 'auto' ? undefined : value === 'prefer' },
        ...(value === 'prefer' && settings.technique?.daily === true
          ? { technique: { ...settings.technique, daily: undefined } }
          : {}),
      });
    } catch {
      fail('Couldn’t save. Please try again.');
    }
  }
  return (
    <>
      {piano ? (
        <AtPiano refresh={refresh} l={l} days={p.pianoDays} />
      ) : (
        <Session
          refresh={refresh}
          lesson={l}
          key={run}
          restart={() => {
            reset((i) => i + 1);
            window.scrollTo(0, 0);
          }}
        />
      )}
      {!piano && (
        <a className="mu-apply" href={url(l) + '&piano'}>
          <Icon name="piano" size={22} />
          <span>
            <b>At the piano</b>
            <small>Compare two performances or add a teacher’s note.</small>
          </span>
          <Icon name="arrow" size={17} />
        </a>
      )}
      <a className="mu-apply" href={url(l) + '&piece'}>
        <Icon name="waveform" size={22} />
        <span>
          <b>Shape the score · {piece(projectFor(l.id)!.place.song).title}</b>
          <small>
            Combine dynamics, phrasing, voicing and pedal on the same passage.
          </small>
        </span>
        <Icon name="arrow" size={17} />
      </a>
      <Apply l={l} />
      {(p.last || p.reviews.length > 0) && (
        <section className="mu-panel">
          <div className="mu-row mu-between">
            <b>Last time</b>
            {p.last && (
              <a className="text-link" href={'#/portfolio?take=' + versionId(p.last)}>
                Hear your version <Icon name="arrow" size={16} />
              </a>
            )}
          </div>
          {p.reviews[0] && (
            <p>
              {p.reviews[0].source} · {p.reviews[0].text}
            </p>
          )}
          <small>
            {p.history.length} saved · {p.days} {p.days === 1 ? 'day' : 'days'} with an
            independent listening check · {p.reviews.length} piano notes
          </small>
        </section>
      )}
      <details className="mu-info">
        <summary>Progress & daily practice</summary>
        <p>
          An independent check means you heard the contrast on the first try, recreated
          the model without a hint and heard the effect on replay. Other interpretations
          stay in your portfolio. You can revisit a skill on another day.
        </p>
        <p>
          Your Casio sends fixed loudness and no pedal data. The editor simulates balance,
          loudness and ringing. MIDI captures your notes and releases. Use a responsive
          piano and a real pedal for physical control.
        </p>
        <label>
          10-minute warm-up{' '}
          <select
            value={s?.daily === undefined ? 'auto' : s.daily ? 'prefer' : 'off'}
            onChange={(e) => void preference(e.target.value)}
          >
            <option value="auto">Rotate with Path</option>
            <option value="prefer">Prefer musicality</option>
            <option value="off">Other warm-ups</option>
          </select>
        </label>
        <p>
          One warm-up at a time. A preference replaces any previous warm-up preference.
          Song assignments and gentle returns keep priority.
        </p>
        <a className="text-link" href="#/daily">
          Daily coach <Icon name="arrow" size={15} />
        </a>
        {error && <p role="alert">{error}</p>}
      </details>
    </>
  );
}
export default function Musicality({ query }: { query: URLSearchParams }) {
  const { settings, sessions } = useProgressStore();
  const time = usePracticeTime();
  const [updated, refresh] = useState(0);
  const plan = useMemo(
    () => musicalityPlan(settings, sessions, Math.max(time, updated)),
    [settings, sessions, time, updated]
  );
  const l = byId(query.get('lesson')) ?? plan.next.lesson;
  const map = query.has('lessons');
  if (query.has('expression')) return <Expression query={query} />;
  if (query.has('artistry')) return <Artistry query={query} />;
  return (
    <section className="mu">
      <div className="mu-row mu-between">
        <a className="text-link" href="#/path">
          <Icon name="previous" size={16} /> Piano path
        </a>
        <div className="mu-row mu-tabs">
          <a href="#/musicality" aria-current={!map ? 'page' : undefined}>
            Study
          </a>
          <a href="#/musicality?artistry">Concert artistry</a>
          <a href="#/musicality?expression">Expressive mastery</a>
          <a href="#/musicianship">Advanced musicianship</a>
          <a href="#/artistry">Independent artistry</a>
          <a href="#/ensemble">Ensemble playing</a>
          <a href="#/musicality?lessons" aria-current={map ? 'page' : undefined}>
            All lessons
          </a>
        </div>
      </div>
      <div className="mu-row mu-between">
        <h1>Musicality</h1>
        <a className="mu-meter" href="#/musicality?lessons">
          <small>
            {plan.completed} / {lessons.length} listening checks · {plan.piano} at the
            piano
          </small>
          <progress max={lessons.length} value={plan.completed} />
        </a>
      </div>
      {map ? (
        <Course plan={plan} />
      ) : query.has('piece') ? (
        <Piece l={l} />
      ) : (
        <Practice refresh={refresh} initial={l} piano={query.has('piano')} plan={plan} />
      )}
    </section>
  );
}
