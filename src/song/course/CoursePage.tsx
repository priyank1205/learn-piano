import { compactScore, rangeUrl } from '../../keyboard/range.ts';
import { useMemo, useState, useRef } from 'react';
import { useMidiState } from '../../midi.ts';
import { trainingUrl } from '../../performance/plan.ts';
import type { Performance } from '../../portfolio/capture.ts';
import { store, useProgressStore } from '../../store/index.ts';
import Icon from '../../Icon.tsx';
import { pieceUrl } from '../../lesson/pieces/index.ts';
import { piece, shelfUrl, songUrl, type Shelf } from '../catalog.ts';
import { useScore } from '../editions/useScore.ts';
import { isEdition } from '../editions/index.ts';
import { GoalButton } from '../Library.tsx';
import { useCollection } from '../useCollection.ts';
import { useAudition } from '../useAudition.ts';
import { courses, chapterSpan, lessons, type CourseId } from './plan.ts';
import {
  barLabel,
  hands,
  nextTask,
  pathFor,
  passage,
  performanceClip,
  type Task,
} from './music.ts';
import Practice from './Practice.tsx';
import type { Place } from '../skills/progress.ts';
import { BarLink } from '../skills/BarRoom.tsx';
import './course.css';

export default function CoursePage({
  id,
  view,
  link,
}: {
  id: CourseId;
  view: Shelf;
  link?: Place;
}) {
  useScore(id);
  const { entries, pinned } = useCollection();
  const entry = entries.find((e) => e.id === id)!;
  const progress = entry.course!;
  const song = piece(id),
    course = courses[id];
  const device = useMidiState();
  const path = useMemo(() => pathFor(id), [id]);
  const run = path.at(-1)!;
  const [previewed, setPreviewed] = useState(new Set<string>());
  const [previewLast, setPreviewLast] = useState<string>();
  const trying = !device.connectedInput && !!previewLast;
  const next = trying
    ? nextTask(path, previewed, previewLast)
    : nextTask(path, progress.completed, progress.last);
  const [open, expand] = useState(next.chapter.start);
  const equipment = useProgressStore().settings;
  const [compact, setCompact] = useState(
    link?.compact ?? compactScore(equipment, progress.compact)
  );
  const [bpm, tempo] = useState(
    progress.bpm ?? Math.max(36, Math.round(course.tempo * 0.5))
  );
  const [current, select] = useState<{
    task: Task;
    preview: boolean;
    explore?: number;
    warmBar?: number;
  }>();
  const [revision, restart] = useState(0);
  const [writeError, setWriteError] = useState('');
  const [saving, setSaving] = useState(false);
  const {
    busy,
    issue,
    prepare,
    listenScore,
    listening,
    progress: elapsed,
  } = useAudition();
  const visitRef = useRef({
    start: 0,
    ms: 0,
    id: undefined as string | undefined,
    done: new Set<string>(),
    recordings: new Map<string, Performance>(),
  });
  const full = useMemo(() => passage(id, run, 'together', false), [id, run]);
  const seconds = Math.round((60 * full.beats) / course.tempo);
  const duration = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  function enter(task: Task, preview: boolean, explore?: number, warmBar?: number) {
    restart((n) => n + 1);
    select({ task, preview, explore, warmBar });
    expand(task.chapter.start);
    window.scrollTo(0, 0);
  }
  async function begin(task: Task, preview = !device.connectedInput, explore?: number) {
    if (await prepare(preview)) enter(task, preview, explore);
  }
  async function save(task: Task, ms: number, recording?: Performance, passed = true) {
    if (current?.preview) {
      if (!passed) return;
      setPreviewLast(task.key);
      setPreviewed((old) => new Set(old).add(task.key));
      return;
    }
    if (!recording) return;
    const visit = visitRef.current;
    if (!visit.start) visit.start = recording.ts - ms;
    if (passed) visit.done.add(task.key);
    visit.recordings.set(recording.id, recording);
    visit.ms += ms;
    setWriteError('');
    setSaving(true);
    try {
      visit.id = await store.saveSong(
        {
          id,
          bpm,
          completed: [],
          recordings: [...visit.recordings.values()],
          course: {
            completed: [...visit.done],
            last: passed ? task.key : (progress.last ?? ''),
            compact,
          },
        },
        visit.start,
        visit.ms,
        visit.id
      );
    } catch {
      setWriteError('Progress couldn’t be saved on this device.');
    } finally {
      setSaving(false);
    }
  }
  if (current)
    return (
      <Practice
        key={revision}
        id={id}
        path={path}
        task={current.task}
        explore={current.explore}
        warmBar={current.warmBar}
        preview={current.preview}
        compact={compact}
        bpm={bpm}
        tempo={tempo}
        completed={current.preview ? previewed : progress.completed}
        saving={saving}
        writeError={writeError}
        save={(ms, recording, passed) => void save(current.task, ms, recording, passed)}
        go={(task, bar) => enter(task, current.preview, undefined, bar)}
        back={() => {
          select(undefined);
          window.scrollTo(0, 0);
        }}
      />
    );
  const title = isEdition(id)
    ? 'Practice score · Stage ' + song.stage
    : id === 'sonatina-in-c'
      ? 'First movement'
      : 'Full score';
  const hasRangeChoice = full.notes.some((n) => n.pitch < 36 || n.pitch > 96);
  const activeChapter =
    next.kind === 'run' ? 'Play all the way through' : next.chapter.title;
  const first = !progress.last && !trying;
  const startLabel = first
    ? 'Start learning'
    : progress.finished
      ? 'Play again'
      : 'Continue';
  return (
    <div className="songs course">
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
      <div className="edition-switch">
        <span aria-current="page">{isEdition(id) ? 'Practice score' : 'Full score'}</span>
        <a href={songUrl(id, view) + '&edition=easy'}>
          {isEdition(id) ? 'Theme study' : 'Easy version'} · 8 bars
        </a>
      </div>
      <section className="lake-hero">
        <div className="lake-copy">
          <div className="date-line">
            <Icon name="song" size={16} />
            {song.composer} · {title}
          </div>
          <h1>{song.title}</h1>
          <div className="lake-meta">
            {course.chapters.length} sections
            <i />
            {course.bars} bars
            <i />
            {duration}
          </div>
          <p>
            {first
              ? 'Start with ' +
                (next.to === 1 ? 'one bar' : 'two bars') +
                '. Learn each hand, then play them together.'
              : (trying ? 'Preview · ' : '') +
                activeChapter +
                ' · ' +
                barLabel(next) +
                (next.kind === 'learn' ? ' · ' + hands[next.part] : '')}
            {first && id === 'fur-elise' && (
              <>
                <br />
                <button
                  className="answer-jump"
                  onClick={() => void begin(path.find((t) => t.from === 3)!)}
                >
                  Know the opening? Start at bar 3 <Icon name="arrow" size={15} />
                </button>
              </>
            )}
          </p>
          <div className="lake-actions">
            <button
              className="action primary"
              disabled={busy}
              onClick={() => void begin(next)}
            >
              {device.connectedInput
                ? startLabel
                : first
                  ? 'Try on screen'
                  : 'Preview next'}{' '}
              <Icon name="arrow" />
            </button>
            <button
              className="action secondary"
              disabled={busy}
              onClick={() => void listenScore(id, performanceClip(full, course.tempo))}
            >
              <Icon name={listening ? 'pause' : 'play'} size={16} />
              {listening ? 'Stop' : 'Listen'}
            </button>
          </div>
          <div className="lake-preview">
            <button
              disabled={busy}
              onClick={() => void begin(next, !!device.connectedInput)}
            >
              {device.connectedInput ? 'Try on screen' : 'Connect & learn'}{' '}
              <Icon name="arrow" size={15} />
            </button>
            <span>
              {device.connectedInput ? 'Preview won’t save' : 'MIDI saves progress'}
            </span>
          </div>
          {busy && <span role="status">Preparing your piano…</span>}
          {issue && <span role="alert">{issue}</span>}
        </div>
        {listening && (
          <span className="song-line">
            <i style={{ width: elapsed * 100 + '%' }} />
          </span>
        )}
      </section>
      <a className="song-portfolio text-link" href={pieceUrl(id)}>
        <Icon name="piano" size={17} /> Learn it section by section, with fingering{' '}
        <Icon name="arrow" size={15} />
      </a>
      <BarLink
        place={{
          song: id,
          full: true,
          compact,
          bar: next.from,
          side: next.part === 'together' ? undefined : next.part,
        }}
        link={link}
        count={course.bars}
        busy={busy}
        onClick={({ bar, side }) => {
          const task = path.find(
            (t) => t.kind === 'learn' && t.from <= bar && t.to >= bar && t.part === side
          );
          void begin(task ?? next, !device.connectedInput, bar);
        }}
      />
      <a
        className="song-portfolio text-link"
        href={trainingUrl({
          song: id,
          full: true,
          compact,
          from: link?.bar ?? next.from,
          to: Math.min(course.bars, (link?.bar ?? next.from) + 1),
          part: link?.side ?? next.part,
        })}
      >
        <Icon name="piano" size={17} /> Performance studio <Icon name="arrow" size={15} />
      </a>
      <a className="song-portfolio text-link" href={'#/portfolio?piece=' + id}>
        <Icon name="waveform" size={18} />
        Performance portfolio <Icon name="arrow" size={15} />
      </a>
      <div className="course-summary">
        <div>
          <h2>Your learning path</h2>
          <span>
            {progress.finished
              ? 'Played through'
              : progress.joined + ' of ' + progress.total + ' sections joined'}{' '}
            · {progress.completed.size} parts complete
          </span>
        </div>
        {hasRangeChoice && (
          <label>
            Keyboard
            <select
              value={compact ? 'compact' : 'written'}
              onChange={(e) => setCompact(e.target.value === 'compact')}
            >
              <option value="compact">61 keys</option>
              <option value="written">As written</option>
            </select>
          </label>
        )}
      </div>
      {hasRangeChoice && (
        <a className="text-link" href={rangeUrl(id)}>
          Compare the changed bars →
        </a>
      )}
      <div className="course-meter" aria-hidden="true">
        {course.chapters.map((c) => (
          <i
            key={c.start}
            data-done={progress.completed.has('join-' + c.start)}
            data-active={c === next.chapter}
          />
        ))}
      </div>
      <div className="course-list">
        {course.chapters.map((c, i) => {
          const span = chapterSpan(course, c);
          const join = path.find((t) => t.key === 'join-' + c.start)!;
          const done = progress.completed.has(join.key);
          const expanded = open === c.start;
          const section = path.filter((t) => t.chapter === c && t.kind === 'learn');
          const total = section.filter((t) => progress.completed.has(t.key)).length;
          return (
            <section key={c.start} data-open={expanded}>
              <button
                className="course-row"
                aria-expanded={expanded}
                onClick={() => expand(expanded ? 0 : c.start)}
              >
                <span className="course-number">
                  {done ? <Icon name="check" /> : String(i + 1).padStart(2, '0')}
                </span>
                <span className="course-name">
                  {c.title}
                  <small>
                    {barLabel(span)}
                    {c === next.chapter && !progress.finished ? ' · Up next' : ''}
                  </small>
                </span>
                <small>
                  {done
                    ? 'Joined'
                    : total
                      ? total + ' / ' + section.length
                      : lessons(course, c).length + ' lessons'}
                </small>
                <Icon name="next" size={17} />
              </button>
              {expanded && (
                <div className="course-detail">
                  <p>{c.cue}</p>
                  <div>
                    {lessons(course, c).map((s) => {
                      const parts = section.filter((t) => t.from === s.from);
                      const start =
                        parts.find(
                          (t) => !(trying ? previewed : progress.completed).has(t.key)
                        ) ?? parts[0]!;
                      return (
                        <button
                          key={s.from}
                          disabled={busy}
                          data-current={next === start}
                          onClick={() => void begin(start)}
                        >
                          {barLabel(s)}
                          <span>
                            {parts.map((t) => (
                              <i key={t.key} data-done={progress.completed.has(t.key)} />
                            ))}
                          </span>
                        </button>
                      );
                    })}
                    <button
                      className="course-join"
                      disabled={busy}
                      onClick={() => void begin(join)}
                    >
                      Join section <Icon name="arrow" size={15} />
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
      <div className="course-end">
        <div>
          <h2>Play it through</h2>
          <p>
            All {course.bars} bars, in performance order. Take your time or play to the
            beat with MIDI.
          </p>
        </div>
        <button
          className="action secondary"
          disabled={busy}
          onClick={() => void begin(run)}
        >
          Play full score <Icon name="arrow" />
        </button>
      </div>
      <div className="course-notes">
        <span>
          {isEdition(id)
            ? 'Mutopia · Public Domain. Practice bars follow the MIDI performance. Pickups, repeats and printed numbers may differ. '
            : 'Bars follow the playing order, counting repeats. '}
          {hasRangeChoice && compact
            ? 'On 61 keys, outlying notes move inward by octaves. '
            : ''}
          Listen plays the written pitches.
        </span>
        <a
          className="text-link"
          href={
            id === 'mutopia-757'
              ? 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=757'
              : 'https://www.mutopiaproject.org/ftp/' + course.source + '-a4.pdf'
          }
          target="_blank"
          rel="noreferrer"
        >
          Open sheet music <Icon name="arrow" size={15} />
        </a>
      </div>
    </div>
  );
}
