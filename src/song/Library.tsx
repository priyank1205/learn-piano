import { useState, useMemo } from 'react';
import Icon from '../Icon.tsx';
import { skills } from '../first/profile.ts';
import { coachedPlan } from '../daily/coach.ts';
import { startToday } from '../daily/start.ts';
import { stageOf } from '../mastery/repertoire.ts';
import { isEdition } from './editions/index.ts';
import { store, useProgressStore } from '../store/index.ts';
import { artwork, seconds, songUrl, shelfUrl, type Shelf } from './catalog.ts';
import { isCourse } from './course/plan.ts';
import { browse, type Entry, type Filters } from './library.ts';
import { instruction } from './mastery.ts';
import { parts } from './score.ts';
import { useAudition } from './useAudition.ts';
import { useCollection } from './useCollection.ts';

export function GoalButton({ entry, pinned }: { entry: Entry; pinned?: Entry }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  async function choose() {
    setSaving(true);
    setError(false);
    try {
      await store.writeSettings({ songGoal: entry.goal ? undefined : entry.id });
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="dream-choice">
      {error && <span role="alert">Couldn’t save. Try again.</span>}
      <button
        aria-pressed={entry.goal}
        disabled={saving}
        onClick={() => void choose()}
        title={
          entry.goal
            ? 'Remove dream song'
            : pinned
              ? 'Replace ' + pinned.song.title + ' in daily practice'
              : 'Prepare for this song in daily practice'
        }
      >
        <Icon name={entry.goal ? 'check' : 'sparkle'} size={16} />
        {entry.goal ? 'Remove goal' : pinned ? 'Switch dream song' : 'Set as dream song'}
      </button>
    </div>
  );
}

export function SongFit({ entry }: { entry: Entry }) {
  const { fit, song, goal, path } = entry;
  const assessed = fit.unknown.length !== song.skills.length;
  const allFamiliar = fit.familiar.length === song.skills.length;
  return (
    <section className="song-fit" aria-label="Your fit">
      <details>
        <summary>
          <Icon name="sparkle" size={17} />
          <strong>
            {assessed
              ? fit.familiar.length + ' of ' + song.skills.length + ' skills familiar'
              : 'Skills you’ll practise'}
          </strong>
          <span>{song.skill}</span>
          <Icon name="next" size={16} />
        </summary>
        <div className="fit-skills">
          {song.skills.map((key) => (
            <div key={key}>
              <strong>{skills[key]}</strong>
              {fit.familiar.includes(key) ? (
                <span className="ok">
                  <Icon name="check" size={14} />
                  Familiar
                </span>
              ) : fit.developing.includes(key) ? (
                <span>Developing</span>
              ) : (
                <span>Not assessed</span>
              )}
            </div>
          ))}
        </div>
        <p>
          {assessed
            ? allFamiliar
              ? 'You know the basics. Try the melody with the key guides off.'
              : 'Start with ' +
                skills[fit.next].toLowerCase() +
                (goal ? '.' : '. Choose this song as your goal to practise it daily.')
            : 'Take the skill check to see what’s already familiar.'}{' '}
          <a href={assessed ? '#/fingerprint' : '#/first'}>
            {assessed ? 'See your profile' : 'Find my level'}
          </a>
        </p>
      </details>
      {goal && (
        <div className="goal-note" role="status">
          <span>
            <Icon name="check" size={16} />
            Your dream song
          </span>
          {path.phase === 'Learn'
            ? 'Practice focus · ' + skills[fit.next]
            : path.resting
              ? entry.detail
              : 'Next up · ' + path.task.kind}
          <a className="text-link" href="#/daily?start" onClick={() => startToday()}>
            Daily practice <Icon name="arrow" size={16} />
          </a>
        </div>
      )}
    </section>
  );
}

function description(entry: Entry) {
  const { path, song, goal, fit, progress } = entry;
  if (entry.inCourse)
    return entry.course?.finished
      ? 'You played the full score. Revisit a section or play it through again.'
      : 'Pick up where you left off in the full score.';
  if (path.resting) return entry.detail + '. Play for fun anytime.';
  if (path.phase !== 'Learn') return instruction(path.task);
  if (progress.completed.size)
    return (
      'Continue “' +
      song.titles[Math.floor(progress.resume / 3)] +
      '” · ' +
      parts[progress.resume % 3] +
      '.'
    );
  if (goal)
    return (
      'Warm up with this melody and work on ' +
      skills[fit.next].toLowerCase() +
      ' in daily practice.'
    );
  if (fit.familiar.length)
    return (
      fit.familiar.length + ' of ' + song.skills.length + ' skills familiar. ' + song.tip
    );
  return song.tip;
}
const filterNames = { level: 'Level', skill: 'Skill', genre: 'Genre', mood: 'Mood' };
type Filter = keyof typeof filterNames;
const fields = Object.keys(filterNames) as Filter[];
export type { Filters } from './library.ts';

export default function Library({
  view,
  filters,
  setFilters,
}: {
  filters: Filters;
  view: Shelf;
  setFilters: (f: Filters) => void;
}) {
  const { entries, featured: pick, classics, classicalPick, now } = useCollection();
  const { settings, sessions, recentReps } = useProgressStore();
  const plan = useMemo(
    () => coachedPlan(settings, recentReps, sessions, now),
    [settings, recentReps, sessions, now]
  );
  const stage = plan.adaptation!.stage;
  const saved = settings.savedSongs ?? [];
  const [saving, wait] = useState(false);
  const [error, fail] = useState('');
  async function toggle(id: Entry['id']) {
    if (saving) return;
    wait(true);
    fail('');
    try {
      await store.writeSettings({
        savedSongs: saved.includes(id) ? saved.filter((x) => x !== id) : [id, ...saved],
      });
    } catch {
      fail('Couldn’t save your list. Please try again.');
    } finally {
      wait(false);
    }
  }
  const isClassical = view === 'classical';
  const mine = entries.filter(
    (e) => e.goal || e.status !== 'New' || saved.includes(e.id)
  );
  const shelf = view === 'mine' ? mine : isClassical ? classics : entries;
  const recommended = shelf.find((e) => e.id === plan.place?.song);
  const base = isClassical ? classicalPick : pick;
  const featured =
    view === 'mine'
      ? (mine.find((e) => e.goal) ??
        mine.find((e) => e.status !== 'New') ??
        mine[0] ??
        base)
      : base.goal ||
          (base.status !== 'New' && !base.course?.finished && !base.path.resting)
        ? base
        : (recommended ?? browse(shelf, {}, stage)[0] ?? base);
  const { listening, progress, listen, stop, busy, issue } = useAudition();
  const { song, id, status, goal } = featured;
  const results = browse(shelf, filters, stage);
  const limit = Number(filters.limit ?? 15);
  const playing = listening?.song === id;
  const filtered = !!(filters.stage || filters.q || fields.some((key) => filters[key]));
  const change = (next: Filters) => {
    stop();
    setFilters({ ...next, limit: undefined });
  };
  return (
    <div className="library">
      {!(view === 'mine' && !mine.length) && (
        <section className="lake-hero library-feature" style={artwork(id)}>
          <div className="lake-copy">
            <div className="date-line">
              <Icon name="sparkle" size={17} />
              {goal
                ? 'Your dream song'
                : status === 'New'
                  ? featured.fit.unknown.length === song.skills.length
                    ? isClassical
                      ? 'Classical · Start here'
                      : 'A gentle start'
                    : 'Recommended for you'
                  : status === 'Maintaining'
                    ? featured.detail
                    : 'Continue learning'}
            </div>
            <h1>{song.title}</h1>
            <div className="lake-meta">
              {song.level}
              <i />
              {song.composer ?? song.genre}
              <i />
              {isCourse(id)
                ? isEdition(id)
                  ? 'Practice score + theme'
                  : 'Full score + easy version'
                : song.genre === 'Miniature'
                  ? 'Original miniature'
                  : song.composer
                    ? 'Easy arrangement'
                    : song.mood}
            </div>
            <p>
              {featured === recommended && status === 'New'
                ? (isEdition(id) && !plan.place?.full ? 'Start with the theme. ' : '') +
                  song.tip
                : description(featured)}
            </p>
            <div className="lake-actions">
              <a
                className="action primary"
                href={
                  songUrl(id, view) +
                  (featured.course &&
                  ((!featured.inCourse && status !== 'New') ||
                    (featured === recommended && !plan.place?.full))
                    ? '&edition=easy'
                    : '')
                }
              >
                {status === 'New'
                  ? 'Open song'
                  : status === 'Maintaining'
                    ? 'Revisit song'
                    : 'Continue'}{' '}
                <Icon name="arrow" />
              </a>
              <button className="action secondary" onClick={() => void listen(id)}>
                <Icon name={playing ? 'pause' : 'play'} size={16} />
                {playing ? 'Stop' : isCourse(id) ? 'Preview' : 'Listen'} · {seconds(id)}s
              </button>
            </div>
          </div>
          {playing && (
            <span className="song-line">
              <i style={{ width: 100 * progress + '%' }} />
            </span>
          )}
        </section>
      )}
      <div className="library-controls">
        <div className="library-tabs">
          {(['all', 'classical', 'mine'] as const).map((tab) => (
            <button
              key={tab}
              aria-pressed={view === tab}
              onClick={() => {
                change({});
                if (view !== tab) window.location.hash = shelfUrl(tab);
              }}
            >
              {tab === 'all' ? (
                'All songs'
              ) : tab === 'classical' ? (
                'Classical'
              ) : (
                <>
                  My repertoire <span>{mine.length}</span>
                </>
              )}
            </button>
          ))}
        </div>
        {(view !== 'mine' || mine.length > 0) && (
          <div className="library-filters">
            <input
              type="search"
              value={filters.q ?? ''}
              aria-label="Search repertoire"
              placeholder="Title, composer or opus"
              onChange={(e) => change({ ...filters, q: e.target.value })}
            />
            <button
              className="stage-match"
              aria-pressed={filters.stage === String(stage)}
              onClick={() =>
                change({
                  ...filters,
                  stage: filters.stage ? undefined : String(stage),
                  level: undefined,
                })
              }
            >
              My stage · {stage}
            </button>
            {fields
              .filter((k) => !isClassical || k !== 'genre')
              .map((key) => (
                <label key={key} data-active={!!filters[key]}>
                  <select
                    aria-label={filterNames[key]}
                    value={filters[key] ?? ''}
                    onChange={(e) =>
                      change({
                        ...filters,
                        stage: key === 'level' ? undefined : filters.stage,
                        [key]: e.target.value,
                      })
                    }
                  >
                    <option value="">{filterNames[key]}</option>
                    {[...new Set(shelf.map((e) => e.song[key]))]
                      .sort((a, b) =>
                        key === 'level'
                          ? stageOf(shelf.find((e) => e.song.level === a)!.id) -
                            stageOf(shelf.find((e) => e.song.level === b)!.id)
                          : a.localeCompare(b)
                      )
                      .map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                  </select>
                  <Icon name="next" size={14} />
                </label>
              ))}
            {filtered && (
              <button aria-label="Clear filters" onClick={() => change({})}>
                <Icon name="close" size={16} />
              </button>
            )}
          </div>
        )}
      </div>
      <a className="library-add" href="#/add">
        <Icon name="song" size={20} />
        <span>
          <strong>Have a song of your own?</strong>
          <small>
            Add a MusicXML or MIDI file and the app will make a lesson from it.
          </small>
        </span>
        <Icon name="arrow" size={17} />
      </a>
      <div className="library-count">
        <span role="status">
          {results.length} {results.length === 1 ? 'piece' : 'pieces'} ·{' '}
          {view === 'mine' ? 'Saved and in progress' : 'Closest to your stage first'}
        </span>
        <small>Suggested stages · Previews play the short study</small>
      </div>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Preparing your piano…</p>}
      {issue && <p role="alert">{issue}</p>}
      <section
        className="album-grid"
        aria-label={
          view === 'mine'
            ? 'My repertoire'
            : isClassical
              ? 'Classical pieces'
              : 'Song library'
        }
      >
        {results.slice(0, limit).map(({ id, song, goal, status, detail }) => {
          const active = listening?.song === id;
          return (
            <article key={id} data-active={active}>
              <div className="album-art" style={artwork(id)}>
                <button
                  className="save-piece"
                  disabled={saving}
                  aria-label={(saved.includes(id) ? 'Unsave ' : 'Save ') + song.title}
                  aria-pressed={saved.includes(id)}
                  onClick={() => void toggle(id)}
                >
                  <Icon name="bookmark" size={16} />
                </button>
                {goal && (
                  <span className="goal-tag">
                    <Icon name="sparkle" size={13} />
                    Dream song
                  </span>
                )}
                <button
                  aria-label={(active ? 'Stop ' : 'Listen to ') + song.title}
                  onClick={() => void listen(id)}
                >
                  <Icon name={active ? 'pause' : 'play'} size={16} />
                </button>
                <span className="album-duration">
                  {active ? Math.floor(progress * seconds(id)) + ' / ' : ''}
                  {seconds(id)}s{isCourse(id) && !active ? ' preview' : ''}
                </span>
                {active && (
                  <span className="song-line">
                    <i style={{ width: 100 * progress + '%' }} />
                  </span>
                )}
              </div>
              <a href={songUrl(id, view)}>{song.title}</a>
              <small>
                Stage {stageOf(id)} · {song.composer ?? song.genre}
              </small>
              <span className="album-skill">
                {status === 'New'
                  ? (isCourse(id) ? (isEdition(id) ? 'Score · ' : 'Full score · ') : '') +
                    detail
                  : status + ' · ' + detail}
              </span>
            </article>
          );
        })}
      </section>
      {results.length > limit && (
        <div className="more-pieces">
          <button onClick={() => setFilters({ ...filters, limit: String(limit + 15) })}>
            Show {Math.min(15, results.length - limit)} more{' '}
            <Icon name="next" size={16} />
          </button>
        </div>
      )}
      {!results.length && (
        <section className="library-empty" role="status">
          <Icon name="song" size={24} />
          <h2>
            {filtered ? 'No songs match this combination' : 'Make this space yours'}
          </h2>
          <p>
            {filtered
              ? 'Try a different mood, genre or level.'
              : 'Use the bookmark on a piece to save it here. You’ll also find your goal and pieces in progress.'}
          </p>
          <button
            onClick={() => {
              change({});
              if (!filtered) window.location.hash = shelfUrl('all');
            }}
          >
            {filtered ? 'Clear filters' : 'Browse songs'}
            <Icon name="arrow" size={16} />
          </button>
        </section>
      )}
    </div>
  );
}
