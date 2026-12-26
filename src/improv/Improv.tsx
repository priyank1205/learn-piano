import { entryFor } from '../curriculum/entry.ts';
import { Guide } from '../teaching/Classroom.tsx';
import { improvLesson } from '../teaching/improv.ts';
import { useMemo, useRef, useState, type RefObject } from 'react';
import { useProgressStore } from '../store/index.ts';
import { asOf, usePracticeTime } from '../journey/usePracticeTime.ts';
import { midi } from '../midi.ts';
import Keyboard from '../ear/Keyboard.tsx';
import { useLessonSaving, useDailyLesson, useLessonPause } from '../daily/lesson.ts';
import Icon from '../Icon.tsx';
import { validDraft, type Draft } from '../theory/studio.ts';
import { pretty } from '../theory/music.ts';
import { circle } from '../theory/tonality.ts';
import { byId, chapters, jam, lessons, lessonUrl, type Lesson } from './lessons.ts';
import { improvPlan, type Plan, type Take } from './path.ts';
import { score, setupFor, type Setup } from './score.ts';
import { observe, type Recording } from './take.ts';
import { saveTake, keepTake } from './save.ts';
import { Stage, Options, Roll } from './Stage.tsx';
import { useBand } from './useBand.ts';
import '../first/first.css';
import '../reading/reading.css';
import './improv.css';

const takeUrl = (t: Take) => '#/improv?take=' + t.ts;
const stamp = (t: Take) =>
  new Date(t.ts).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
function Navigation({ plan }: { plan: Plan }) {
  return (
    <nav className="read-top" aria-label="Improvisation">
      <span>
        <a href="#/improv">
          <Icon name="sparkle" size={18} /> Improvisation
        </a>
      </span>
      <a href="#/improv?lessons">
        Lessons · {plan.completed}/{lessons.length}
      </a>
      <a href="#/musicianship">Advanced musicianship</a>
      <a href="#/improv?jam">Free jam</a>
      <a href="#/improv?takes">My takes</a>
      <a href="#/roadmap">Roadmap</a>
    </nav>
  );
}

function stretchKey(p: Plan['stretch']) {
  return (
    circle.find(
      (key) => !p.keys.has(key) && key !== (p.last?.setup.key ?? p.lesson.key ?? 'C')
    ) ??
    circle.find((key) => !p.keys.has(key)) ??
    circle[0]!
  );
}
const stretchUrl = (p: Plan['stretch']) => lessonUrl(p.lesson.id) + '&stretch';

function Contents({ plan }: { plan: Plan }) {
  const { next } = plan;
  return (
    <div className="read-map">
      <h1>Your improvisation path</h1>
      <div className="read-route">
        <div>
          <small>
            {plan.completed} of {lessons.length} goals kept
          </small>
          <h2>
            {plan.finished
              ? 'Try ' + next.lesson.title + ' in ' + pretty(stretchKey(next))
              : next.lesson.title}
          </h2>
        </div>
        <a
          className="action primary"
          href={plan.finished ? stretchUrl(next) : lessonUrl(next.lesson.id)}
        >
          Continue <Icon name="arrow" />
        </a>
      </div>
      <p>
        Choose any lesson. Play, listen back and decide if you hear the goal. Keeping a
        take marks that step and schedules a review.
      </p>
      <details open={plan.finished}>
        <summary>
          <Icon name="sparkle" />
          After lesson 30 · Play without lights
          <Icon name="next" />
        </summary>
        <p className="imp-goal">
          Take each chapter project through twelve keys. Try it by ear on another day.
          Keep a take when you hear the goal, then compare your phrasing with an earlier
          key.
        </p>
        {plan.projects.map((p) => (
          <a className="read-choice" key={p.lesson.id} href={stretchUrl(p)}>
            <span>{p.index + 1}</span>
            <div>
              {p.lesson.title}
              <small>
                {p.keys.size} of 12 keys kept without lights · Try {pretty(stretchKey(p))}
              </small>
            </div>
            <Icon name="arrow" />
          </a>
        ))}
      </details>
      {chapters.map(([title, goal], i) => {
        const group = plan.progress.slice(i * 5, i * 5 + 5);
        return (
          <details key={title} open={group.includes(next)}>
            <summary>
              <span>0{i + 1}</span>
              {title}
              <small>{group.filter((p) => p.done).length} / 5</small>
              <Icon name="next" />
            </summary>
            <p className="imp-goal">{goal}</p>
            {group.map((p) => (
              <a
                className="read-choice"
                key={p.lesson.id}
                href={lessonUrl(p.lesson.id)}
                aria-current={p === next ? 'step' : undefined}
              >
                <span>{p.index + 1}</span>
                <div>
                  {p.lesson.title}
                  <small>
                    {p.due >= 0
                      ? 'Ready to revisit'
                      : p.done
                        ? 'Kept on ' + p.days + (p.days === 1 ? ' day' : ' days')
                        : p.last
                          ? 'Tried · ' + p.attempts.length + ' saved'
                          : p.lesson.bars + ' bars'}
                  </small>
                </div>
                <Icon name={p.done ? 'check' : 'arrow'} />
              </a>
            ))}
          </details>
        );
      })}
    </div>
  );
}

function Archive({ plan }: { plan: Plan }) {
  const [only, filter] = useState(false);
  const takes = plan.takes.filter((t) => !only || plan.kept.has(t.ts));
  return (
    <div className="read-map">
      <div className="section-head">
        <h1>My takes</h1>
        <button aria-pressed={only} onClick={() => filter(!only)}>
          {only ? 'Show all' : 'Kept only'}
        </button>
      </div>
      <p>
        {takes.length
          ? 'Open a take to hear it or try the same backing again. Saved on this device.'
          : only
            ? 'No kept takes yet. Listen back and keep one you like.'
            : 'Play a phrase to save your first take here.'}
      </p>
      {!takes.length && (
        <a className="action primary" href="#/improv">
          Go to practice <Icon name="arrow" />
        </a>
      )}
      {takes.map((t) => (
        <a className="read-choice" href={takeUrl(t)} key={t.ts}>
          <span>
            <Icon name={plan.kept.has(t.ts) ? 'sparkle' : 'play'} />
          </span>
          <div>
            {byId(t.setup.id)?.title} · {pretty(t.setup.key)}
            <small>
              {stamp(t)} · {t.setup.tempo} bpm · {t.source === 'midi' ? 'MIDI' : 'Screen'}{' '}
              · {t.notes.length} notes
            </small>
          </div>
          <Icon name="arrow" />
        </a>
      ))}
    </div>
  );
}

type Props = {
  plan: Plan;
  requested?: Lesson;
  archived?: Take;
  draft?: Draft;
  custom: boolean;
  stretch: boolean;
  unlit: boolean;
  visit: RefObject<string | undefined>;
  preview: boolean;
  setPreview: (p: boolean) => void;
  split: number;
};
function Room({
  plan,
  requested,
  archived,
  draft,
  custom,
  stretch,
  unlit,
  visit,
  preview,
  setPreview,
  split,
}: Props) {
  const daily = useDailyLesson();
  const [lesson] = useState(
    () => byId(archived?.setup.id ?? '') ?? requested ?? plan.next.lesson
  );
  const index = lessons.findIndex((l) => l.id === lesson.id);
  const free = lesson.id === 'jam';
  const previous = plan.takes.filter((t) => t.setup.id === lesson.id);
  const [s, change] = useState<Setup>(() => {
    if (archived) return archived.setup;
    if (custom && draft)
      return {
        ...setupFor(jam),
        groove: 'draft',
        draft,
        key: draft.key,
        tempo: draft.tempo,
      };
    const preset = setupFor(lesson, previous.length);
    if (unlit && !free) return { ...preset, lights: false };
    if (!free && (stretch || (!requested && plan.finished)))
      return { ...preset, lights: false, key: stretchKey(plan.progress[index]!) };
    const recent = previous[0];
    if (recent && !free) return { ...recent.setup, variant: previous.length };
    return preset;
  });
  const music = useMemo(() => score(s), [s]);
  const [take, show] = useState(archived);
  const [saved, status] = useState<'busy' | 'saved' | 'error'>('saved');
  const [saveError, error] = useState(false);
  const [keeping, mark] = useState(false);
  const [section, select] = useState(-1);
  const raw = useRef<Recording | undefined>(undefined);
  const band = useBand(s, music, preview, (recording) => {
    const t: Take = {
      ts: Date.now(),
      source: preview ? 'screen' : 'midi',
      notes: recording.notes,
      setup: s,
    };
    raw.current = recording;
    show(t);
    window.scrollTo(0, 0);
    void persist(t, recording);
  });
  useLessonPause(band.paused !== undefined);
  useLessonSaving(saved === 'busy' || keeping);
  async function persist(t: Take, r: Recording) {
    status('busy');
    try {
      if (!daily?.preview)
        visit.current = await saveTake(t, r, visit.current, daily?.write);
      daily?.record('practice');
      status('saved');
    } catch {
      status('error');
    }
  }
  async function keep(t: Take) {
    mark(true);
    error(false);
    try {
      await keepTake(t.ts);
      daily?.record('kept');
    } catch {
      error(true);
    } finally {
      mark(false);
    }
  }
  function again(patch: Partial<Setup> = {}) {
    band.reset();
    select(-1);
    error(false);
    change({ ...s, variant: s.variant + 1, ...patch });
    show(undefined);
  }
  const bar = music.bars[band.index]!;
  const ready = !band.mode && band.paused === undefined;
  const demo = band.mode === 'demo';
  const sounded =
    demo || (band.live && bar.listen)
      ? [...music.calls, ...(demo ? music.example : [])]
          .filter((n) => n.beat <= band.beat && n.beat + n.length > band.beat)
          .map((n) => n.pitch)
      : [];
  const otherKey = circle[(circle.indexOf(s.key) + 1) % circle.length]!;
  const previousTake =
    take &&
    (s.id === 'move'
      ? previous.find(
          (p) => p.ts < take.ts && p.setup.key !== s.key && p.notes.length >= 2
        )
      : previous.find((p) => p.ts < take.ts));
  const earlierMusic = useMemo(
    () => (previousTake ? score(previousTake.setup) : undefined),
    [previousTake]
  );
  const help = band.issue && <p role="alert">{band.issue}</p>;
  if (take) {
    const { fact, suggestion, previousKey } = observe(take, music, previous, split);
    const compare = previousTake;
    const kept = plan.kept.has(take.ts);
    const comparing = band.mode === 'compare' && compare;
    const from = Math.max(0, section) * music.meter;
    const to = section < 0 ? music.beats : Math.min(music.beats, from + 4 * music.meter);
    const slow = section < 0 ? 1 : 0.75;
    const next = plan.next.lesson;
    const done = free || plan.finished;
    return (
      <div className="read-recap imp-recap">
        <small>
          {lesson.title} · {pretty(s.key)} · {s.tempo} bpm ·{' '}
          {take.source === 'midi' ? 'MIDI' : 'Screen'}
        </small>
        <h1>{kept ? 'Idea kept' : free ? 'Your improvisation' : 'Listen back'}</h1>
        <Roll
          notes={comparing ? comparing.notes : take.notes}
          music={comparing ? earlierMusic! : music}
          band={band}
        />
        {s.bars >= 8 && (
          <div className="imp-passages">
            <label>
              Replay
              <select
                value={section}
                disabled={!!band.mode || band.busy}
                onChange={(e) => select(Number(e.target.value))}
              >
                <option value={-1}>Whole take</option>
                {music.bars.map(
                  (bar, i) =>
                    i % 4 === 0 && (
                      <option key={i} value={i}>
                        Bars {i + 1}–{i + 4} · {pretty(bar.symbol)} · 75% speed
                      </option>
                    )
                )}
              </select>
            </label>
            {band.mode && !comparing && <small>Bar {band.index + 1}</small>}
          </div>
        )}
        <div className="read-buttons">
          {band.mode ? (
            <button onClick={band.halt}>
              <Icon name="pause" /> Stop
            </button>
          ) : (
            <>
              <button
                disabled={band.busy}
                onClick={() => void band.start('replay', take.notes, from, to, slow)}
              >
                <Icon name="play" />
                {s.backing || lesson.turn ? 'Hear together' : 'Hear my take'}
              </button>
              {(s.backing || lesson.turn) && (
                <button
                  disabled={band.busy}
                  onClick={() => void band.start('solo', take.notes, from, to, slow)}
                >
                  Just me
                </button>
              )}
            </>
          )}
          {comparing && (
            <small>
              Comparing · {pretty(comparing.setup.key)} · {stamp(comparing)}
            </small>
          )}
          {compare && !band.mode && (
            <button
              disabled={band.busy}
              onClick={() =>
                void band.start('compare', [], 0, score(compare.setup).beats, 1, compare)
              }
            >
              Compare · {pretty(compare.setup.key)} · {stamp(compare)}
            </button>
          )}
        </div>
        {help}
        <p>{pretty(fact)}</p>
        {!kept && <h2>{suggestion ?? lesson.question}</h2>}
        {kept && !daily && (
          <p>
            {done ? 'You can revisit this take in My takes.' : 'Next up · ' + next.title}
          </p>
        )}
        <div className="read-buttons">
          {daily && (
            <button
              disabled={saved === 'busy' || keeping}
              onClick={daily.leave}
              className={daily.preview || kept ? 'primary' : ''}
            >
              Continue daily <Icon name="arrow" />
            </button>
          )}
          {kept && !daily && !done && (
            <a className="action primary" href={lessonUrl(next.id)}>
              Next lesson <Icon name="arrow" />
            </a>
          )}
          {kept && !daily && plan.finished && !free && (
            <a className="action primary" href="#/improv?lessons">
              Play in more keys <Icon name="arrow" />
            </a>
          )}
          {kept && free && (
            <a className="action primary" href="#/improv?takes">
              My takes <Icon name="arrow" />
            </a>
          )}
          {!daily?.preview && !kept && !suggestion && (
            <button
              className="primary"
              disabled={saved !== 'saved' || keeping}
              onClick={() => void keep(take)}
            >
              <Icon name="check" />
              Yes, keep this
            </button>
          )}
          {suggestion && s.id === 'move' && !previousKey && take.notes.length >= 2 && (
            <button
              disabled={saved !== 'saved'}
              className="primary"
              onClick={() => again({ key: otherKey })}
            >
              Try in {pretty(otherKey)}
            </button>
          )}
          <button
            disabled={saved === 'busy' || keeping}
            className={suggestion && s.id !== 'move' ? 'primary' : ''}
            onClick={() => again()}
          >
            <Icon name="repeat" />
            Try again
          </button>
          {!kept && s.tempo > 50 && (
            <button
              disabled={saved === 'busy' || keeping}
              onClick={() => again({ tempo: Math.max(50, s.tempo - 10) })}
            >
              Go slower
            </button>
          )}
          {kept && (
            <button onClick={() => again({ lights: false, key: otherKey })}>
              Try {pretty(otherKey)} without lights
            </button>
          )}
        </div>
        <small role="status">
          {daily?.preview
            ? 'On-screen preview · Unsaved'
            : saved === 'busy'
              ? 'Saving…'
              : saved === 'saved'
                ? 'Saved in My takes · ' + stamp(take)
                : 'Couldn’t save this take.'}
        </small>
        {saved === 'error' && (
          <button onClick={() => void persist(take, raw.current!)}>Retry save</button>
        )}
        {saveError && <p role="alert">Couldn’t mark this idea. Try keeping it again.</p>}
      </div>
    );
  }
  const guide = s.lights ? [...bar.low, ...bar.melody] : [];
  const cue = s.lights
    ? lesson.cue
    : lesson.cue.replaceAll('lit ', '').replaceAll('light', 'key');
  return (
    <>
      <div className="read-head">
        <div>
          <small>
            {free
              ? 'Play your way'
              : index +
                1 +
                ' / ' +
                lessons.length +
                ' · ' +
                chapters[Math.floor(index / 5)]![0]}
          </small>
          <h1>{lesson.title}</h1>
        </div>
      </div>
      {ready && !free && !band.busy && (
        <Guide
          id={'improv/' + lesson.id}
          preview={preview}
          cue="Borrow a short idea, then make it your own."
          build={() => improvLesson(lesson, music, s.tempo)}
        />
      )}
      <p className="imp-cue">
        {!s.lights && !free && <strong>In {pretty(s.key)} · </strong>}
        {cue}
      </p>
      <Stage band={band} music={music} setup={s} />
      <div className="imp-controls">
        <div className="read-buttons">
          {ready ? (
            <>
              <button
                className="primary"
                disabled={band.busy}
                onClick={() => void band.start('live')}
              >
                <Icon name="play" />
                {band.busy ? 'Preparing piano…' : 'Start playing'}
              </button>
              <button disabled={band.busy} onClick={() => void band.start('demo')}>
                <Icon name="sound" />
                Hear an idea
              </button>
            </>
          ) : band.paused !== undefined ? (
            <>
              <button
                className="primary"
                disabled={band.busy}
                onClick={() => void band.start('live', [], band.paused)}
              >
                Resume bar {band.index + 1}
              </button>
              <button onClick={band.reset}>Reset</button>
              <small>This bar starts over.</small>
            </>
          ) : demo ? (
            <>
              <button onClick={band.halt}>
                <Icon name="pause" />
                Stop example
              </button>
              <small>Listen first. Your turn comes next.</small>
            </>
          ) : (
            <>
              <button onClick={band.pause}>
                <Icon name="pause" />
                Pause
              </button>
              <button onClick={() => void band.start('live')}>
                <Icon name="repeat" />
                Restart
              </button>
              <small>
                {band.counting
                  ? 'Start after the count'
                  : bar.listen
                    ? 'Your answer comes next'
                    : band.index === music.bars.length - 1
                      ? 'Recording · Last bar'
                      : 'Recording · ' + (music.bars.length - band.index) + ' bars left'}
              </small>
            </>
          )}
        </div>
        {ready && !band.busy && (
          <details className="read-tools">
            <summary>Give me a hint</summary>
            <p>{lesson.tip}</p>
          </details>
        )}
      </div>
      {help}
      <Keyboard
        preview={preview}
        noteLabelsOnly
        sharps={!s.key.includes('b') && s.key !== 'F'}
        play={band.play}
        guide={guide}
        selected={sounded}
        range={music.range}
        caption={preview ? 'Screen piano' : 'MIDI · Connected'}
        disabled={!ready || band.busy}
        connect={async () => {
          if (!preview) setPreview(true);
          else if (await band.prepare(false)) setPreview(false);
        }}
      />
      {ready && !band.busy && (
        <>
          <Options setup={s} change={change} draft={draft} lesson={lesson} />
          {!daily && previous[0] && (
            <a className="text-link" href={takeUrl(previous[0])}>
              Hear your last take <Icon name="arrow" />
            </a>
          )}
          {!daily && plan.review && plan.review.lesson !== lesson && !free && (
            <a className="text-link" href={stretchUrl(plan.review)}>
              <Icon name="repeat" /> Ready for review · {plan.review.lesson.title}
            </a>
          )}
        </>
      )}
    </>
  );
}

export default function Improv({ query }: { query: URLSearchParams }) {
  const store = useProgressStore();
  const now = asOf(usePracticeTime(), store.sessions);
  const plan = improvPlan(
    store.settings.improv,
    store.sessions,
    now,
    entryFor(store.settings, 'improv')
  );
  const visit = useRef<string | undefined>(undefined);
  const daily = useDailyLesson();
  const [preview, setPreview] = useState(() => daily?.preview ?? !midi.connectedInput);
  const saved = store.settings.theory?.draft;
  const draft = validDraft(saved) ? saved : undefined;
  const archived = plan.takes.find((t) => t.ts === Number(query.get('take')));
  const requested = query.has('jam') ? jam : byId(query.get('lesson') ?? '');
  return (
    <section className="reading improv">
      {!daily && <Navigation plan={plan} />}
      {query.has('lessons') ? (
        <Contents plan={plan} />
      ) : query.has('takes') || (query.has('take') && !archived) ? (
        <Archive plan={plan} />
      ) : (
        <Room
          key={query.toString()}
          {...{ plan, visit, preview, setPreview, draft, archived, requested }}
          custom={query.has('jam') && query.has('draft')}
          stretch={query.has('stretch')}
          unlit={query.has('unlit')}
          split={store.settings.splitPoint}
        />
      )}
    </section>
  );
}
