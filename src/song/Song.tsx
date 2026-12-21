import { useState } from 'react';
import { session } from '../audio/index.ts';
import { useMidiState } from '../midi.ts';
import { useProgressStore } from '../store/index.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import Icon from '../Icon.tsx';
import { clip, finale, parts, recommendation, repertoire, score } from './score.ts';
import Studio from './Studio.tsx';
import Path from './Path.tsx';
import Training from './Training.tsx';

import {
  chooseTask,
  instruction,
  reviewLabel,
  type Phase,
  type Assignment,
} from './mastery.ts';
import {
  artwork,
  isSong,
  piece,
  seconds,
  shelfUrl,
  type Shelf,
  type SongId,
} from './catalog.ts';
import { useAudition } from './useAudition.ts';
import Library, { SongFit, GoalButton, type Filters } from './Library.tsx';
import { useCollection } from './useCollection.ts';
import { isEdition } from './editions/index.ts';
import { isCourse } from './course/plan.ts';
import { linkedBar, type Place } from './skills/progress.ts';
import { BarLink } from './skills/BarRoom.tsx';
import CoursePage from './course/CoursePage.tsx';
import { songUrl } from './catalog.ts';
import './song.css';
import './library.css';

type Progress = ReturnType<typeof repertoire>;
type Lesson = {
  explore?: number;
  stage: number;
  bpm: number;
  preview: boolean;
  review?: number;
  task?: Assignment;
};

function Recordings({
  song,
  takes,
  back,
  review,
}: {
  song: SongId;
  takes: Progress['takes'];
  back: () => void;
  review: (index: number, bpm: number) => void;
}) {
  const [index, pick] = useState(takes.length - 1);
  const selected = takes[index]!;
  const date = (ts: number) =>
    new Date(ts).toLocaleString(undefined, {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  const first = takes[0]!;
  const mode = (recording: typeof first) =>
    recording.fromMemory === undefined
      ? undefined
      : recording.fromMemory
        ? 'Score hidden'
        : 'With help';
  const trouble = selected.trouble;
  return (
    <section className="song-center">
      <button className="song-back" onClick={back}>
        <Icon name="previous" /> Back to song
      </button>
      <div className="song-cover" />
      <div className="eyebrow">Your repertoire</div>
      <h1>{piece(song).title}</h1>
      <label>
        Performance{' '}
        <select value={index} onChange={(e) => pick(Number(e.target.value))}>
          {takes.map((t, i) => (
            <option key={t.id} value={i}>
              {i + 1} · {date(t.ts)} · {t.timed ? t.bpm + ' bpm' : 'Own pace'}
              {t.fromMemory ? ' · From memory' : ''}
            </option>
          ))}
        </select>
      </label>
      <TakePlayer
        key={selected.id}
        first={index ? first.take : null}
        firstLabel={{
          title: 'First performance',
          date: date(first.ts),
          detail: mode(first),
        }}
        latest={selected.take}
        latestLabel={{
          title: 'Performance ' + (index + 1),
          date: date(selected.ts),
          detail: mode(selected),
        }}
        example={{
          label: piece(song).composer ? 'Hear arrangement' : 'Hear original',
          notes: clip(score(finale, song), piece(song).tempo),
        }}
      />
      {trouble !== undefined && (
        <button className="action primary" onClick={() => review(trouble, selected.bpm)}>
          Practise the tricky change <Icon name="arrow" />
        </button>
      )}
    </section>
  );
}

function SongPage({
  link,
  song,
  launch,
  view,
}: {
  view: Shelf;
  song: SongId;
  link?: Place;
  launch: (lesson: Lesson) => void;
}) {
  const s = useProgressStore();
  const device = useMidiState();
  const { entries, now, pinned } = useCollection();
  const entry = entries.find((e) => e.id === song)!;
  const {
    progress: { completed, resume, takes, bpm },
    path: state,
    song: { level, genre, mood, titles, composer, edition },
  } = entry;
  const [chosen, select] = useState<Phase>();
  const selected = chosen ?? state.phase;
  const task =
    selected === 'Learn'
      ? undefined
      : chooseTask(selected === 'Retain' && !state.due ? 'Perform' : selected, state);
  const returning = selected === 'Retain' && state.due;
  const summary = task
    ? returning && state.resting
      ? reviewLabel(state.due!, now) + '. You can also play today for fun.'
      : selected === 'Retain' && !state.due
        ? 'Two independent performances start your spaced reviews. Try one from memory.'
        : instruction(task)
    : undefined;
  const suggested = recommendation(s.settings.firstSession?.profile, s.recentReps, song);
  const [archive, setArchive] = useState(false);
  const {
    busy,
    issue,
    disconnected,
    listening,
    playing,
    progress,
    prepare,
    listen,
    stop,
  } = useAudition();
  const duration = seconds(song);
  const next = task ? finale : resume;
  async function start(preview: boolean) {
    if (!task) return learn(next, preview);
    if (await prepare(preview)) launch({ stage: finale, bpm: task.bpm, task, preview });
  }
  async function learn(stage: number, preview: boolean, review?: number, speed?: number) {
    if (!(await prepare(preview))) return;
    launch({ stage, bpm: speed ?? bpm ?? suggested.bpm, preview, review });
  }
  const exploreStage = next === finale ? 0 : next;
  if (archive)
    return (
      <>
        <Recordings
          song={song}
          takes={takes}
          back={() => setArchive(false)}
          review={(index, speed) =>
            void learn(finale, !device.connectedInput, index, speed)
          }
        />
        {issue && <p role="alert">{issue}</p>}
      </>
    );
  return (
    <div className="songs">
      <div className="song-breadcrumb">
        <a className="text-link" href={shelfUrl(view)}>
          <Icon name="previous" />
          {view === 'classical'
            ? 'Classical'
            : view === 'mine'
              ? 'My repertoire'
              : 'Song library'}
        </a>
        <GoalButton entry={entry} pinned={pinned} />
      </div>
      {isCourse(song) && (
        <div className="edition-switch">
          <a href={songUrl(song, view)}>
            {isEdition(song) ? 'Practice score' : 'Full score'}
          </a>
          <span aria-current="page">
            {isEdition(song) ? 'Theme study' : 'Easy version'} · 8 bars
          </span>
        </div>
      )}
      <section className="lake-hero">
        <div className="lake-copy">
          <div className="date-line">
            <Icon name="song" size={17} />
            {task
              ? 'Song mastery · ' + selected
              : takes.length
                ? 'In your repertoire'
                : completed.size
                  ? 'In progress'
                  : entry.goal
                    ? 'Your dream song'
                    : composer
                      ? isEdition(song)
                        ? 'Theme study'
                        : genre === 'Miniature'
                          ? 'Original miniature'
                          : 'Classical · Easy arrangement'
                      : 'Learn a song'}
          </div>
          <h1>{piece(song).title}</h1>
          {composer && (
            <div className="piece-credit">
              {composer} · {edition}
            </div>
          )}
          <div className="lake-meta">
            {level} <i /> {composer ? '8 bars' : genre} <i /> {mood} <i /> {duration} sec
          </div>
          <p>
            {summary ??
              (next === finale ? (
                'Bring all four phrases together at your own pace or with a beat.'
              ) : completed.size ? (
                'Pick up at “' +
                titles[Math.floor(next / 3)] +
                '” · ' +
                parts[next % 3] +
                '.'
              ) : song === 'fur-elise' ? (
                <>
                  Already know the opening? <br />
                  <button
                    className="answer-jump"
                    disabled={busy}
                    onClick={() => void learn(3, !device.connectedInput)}
                  >
                    {device.connectedInput ? 'Start' : 'Preview'} phrase 2 · {titles[1]}{' '}
                    <Icon name="arrow" size={15} />
                  </button>
                </>
              ) : (
                suggested.text
              ))}
          </p>
          <div className="lake-actions">
            <button
              className="action primary"
              disabled={busy}
              onClick={() => void start(false)}
            >
              <Icon name="piano" />
              {!device.connectedInput
                ? task
                  ? 'Connect & play'
                  : 'Connect & learn'
                : task
                  ? {
                      Connect: 'Join the phrases',
                      Remember: 'Try from memory',
                      Polish: 'Practise timing',
                      Perform: 'Perform',
                      Retain: 'Play from memory',
                    }[task.kind]
                  : next === finale
                    ? composer
                      ? 'Play arrangement'
                      : 'Play full song'
                    : completed.size
                      ? 'Continue lesson'
                      : 'Start learning'}
            </button>
            <button
              className="action secondary"
              disabled={busy}
              onClick={() => void listen(song)}
            >
              <Icon name={listening?.stage === finale ? 'pause' : 'play'} size={16} />
              {listening?.stage === finale ? 'Stop' : 'Listen'}
            </button>
          </div>
          <div className="lake-preview">
            <button onClick={() => void start(true)}>
              Try on screen <Icon name="arrow" size={15} />
            </button>
            <span>Preview won’t save</span>
          </div>
          {busy && <span role="status">Preparing your piano…</span>}
          {issue && (
            <span role="alert">
              {device.connectedInput &&
              session.status === 'ready' &&
              issue === disconnected
                ? 'Keyboard connected. Start when you’re ready.'
                : issue}
            </span>
          )}
        </div>
        {listening && (
          <span className="song-line">
            <i style={{ width: 100 * progress + '%' }} />
          </span>
        )}
      </section>
      <BarLink
        place={{
          song,
          full: false,
          compact: true,
          bar: Math.floor(exploreStage / 3) * 2 + 1,
          side: exploreStage % 3 === 1 ? 'left' : 'right',
        }}
        link={link}
        count={8}
        busy={busy}
        onClick={async ({ bar, side }) => {
          const preview = !device.connectedInput;
          if (await prepare(preview))
            launch({
              stage: Math.floor((bar - 1) / 2) * 3 + (side === 'left' ? 1 : 0),
              preview,
              bpm: bpm ?? suggested.bpm,
              explore: bar,
            });
        }}
      />
      <a
        className="song-portfolio text-link"
        href={'#/performance?piece=' + song + '&edition=easy'}
      >
        <Icon name="piano" size={17} /> Performance studio <Icon name="arrow" size={15} />
      </a>
      <a
        className="song-portfolio text-link"
        href={'#/portfolio?piece=' + song + '&edition=easy'}
      >
        <Icon name="waveform" size={18} />
        Performance portfolio <Icon name="arrow" size={15} />
      </a>
      <SongFit entry={entry} />
      <Path
        state={state}
        selected={selected}
        onSelect={(phase) => {
          stop();
          select(phase);
          window.scrollTo(0, 0);
        }}
        completed={completed.size}
        now={now}
      />
      <div className="song-section">
        <h2>Learn in four phrases</h2>
        <span>
          {completed.size
            ? completed.size + ' of ' + finale + ' parts learnt'
            : 'Right hand → Left hand → Together'}
        </span>
      </div>
      <div className="song-chapters">
        {titles.map((title, i) => {
          const stage = i * 3;
          const done = parts.map((_, k) => completed.has(stage + k));
          const index = done.indexOf(false);
          const current = playing === i;
          const active = listening?.stage === stage + 2;
          return (
            <div className="song-chapter" key={title} data-current={current}>
              <button
                className="chapter-play"
                aria-label={(active ? 'Stop ' : 'Hear ') + title}
                disabled={busy}
                onClick={() => void listen(song, stage + 2)}
              >
                <Icon name={active ? 'pause' : current ? 'waveform' : 'play'} size={15} />
              </button>
              <button
                className="chapter-body"
                disabled={busy}
                onClick={() =>
                  void learn(stage + Math.max(index, 0), !device.connectedInput)
                }
              >
                <span>
                  {index === -1 ? (
                    <>
                      <Icon name="check" size={15} /> Learnt
                    </>
                  ) : (
                    'Phrase 0' + (i + 1)
                  )}
                </span>
                <strong>{title}</strong>
                <span className="chapter-progress">
                  {done.map((d, k) => (
                    <i key={k} data-done={d} />
                  ))}
                </span>
                <small>
                  {!device.connectedInput
                    ? 'Try on screen'
                    : index === -1
                      ? 'Play again'
                      : parts[index]}{' '}
                  <Icon name="arrow" size={15} />
                </small>
              </button>
            </div>
          );
        })}
      </div>
      <div className="lake-footer">
        <button
          disabled={busy}
          onClick={() => void learn(finale, !device.connectedInput)}
        >
          <Icon name="song" /> {device.connectedInput ? 'Play' : 'Try'} the full{' '}
          {composer ? 'arrangement' : 'song'} <Icon name="arrow" size={16} />
        </button>
        {takes.length > 0 && (
          <button
            onClick={() => {
              stop();
              setArchive(true);
              window.scrollTo(0, 0);
            }}
          >
            <Icon name="waveform" /> My performances ({takes.length})
          </button>
        )}
      </div>
    </div>
  );
}

export default function Song({
  id,
  view,
  easy,
  query,
}: {
  query: URLSearchParams;
  id: string | null;
  view: Shelf;
  easy: boolean;
}) {
  const [filters, setFilters] = useState<Filters>({});
  return isSong(id) ? (
    <div key={query.toString()} style={artwork(id)}>
      {isCourse(id) && !easy ? (
        <CoursePage id={id} view={view} link={linkedBar(id, query)} />
      ) : (
        <SelectedSong song={id} view={view} link={linkedBar(id, query)} />
      )}
    </div>
  ) : (
    <Library view={view} filters={filters} setFilters={setFilters} />
  );
}

function SelectedSong({ song, view, link }: { song: SongId; view: Shelf; link?: Place }) {
  const [revision, setRevision] = useState(0);
  const [lesson, setLesson] = useState<Lesson>();
  const change = (next?: Lesson) => {
    window.scrollTo(0, 0);
    setRevision((n) => n + 1);
    setLesson(next);
  };
  const advance = (task: Assignment) =>
    change({ stage: finale, preview: lesson!.preview, bpm: task.bpm, task });
  if (lesson?.task)
    return (
      <Training
        key={revision}
        {...lesson}
        task={lesson.task}
        advance={advance}
        leave={() => change()}
      />
    );
  return lesson ? (
    <Studio song={song} {...lesson} advance={advance} leave={() => change()} />
  ) : (
    <SongPage song={song} view={view} launch={change} link={link} />
  );
}
