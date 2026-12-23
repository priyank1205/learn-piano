import { useState, useRef } from 'react';
import { TuneRow } from '../book/Book.tsx';
import Icon from '../Icon.tsx';
import { store, useProgressStore } from '../store/index.ts';
import { artwork } from '../song/catalog.ts';
import { nodeName } from '../tree.ts';
import { itemsForNode } from '../drills/registry.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import {
  stageUrl,
  lessons,
  studyKey,
  studyUrl,
  subjects,
  type Lesson,
} from './syllabus.ts';
import {
  journey,
  stageNumber,
  studyAt,
  type Journey,
  type StageProgress,
  type Reflection,
} from './progress.ts';
import Studio from './Studio.tsx';
import './path.css';

function Project({
  project,
  open,
}: {
  project: StageProgress['projects'][number];
  open: boolean;
}) {
  const [source, setSource] = useState<Reflection['source']>(
    project.note?.source ?? 'self'
  );
  const [text, write] = useState(project.note?.text ?? '');
  const [saving, save] = useState(false);
  const [error, fail] = useState(false);
  const edited = source !== project.note?.source || text.trim() !== project.note?.text;
  async function submit() {
    save(true);
    fail(false);
    const path = store.settings.path;
    const entry = { ts: Date.now(), source, text: text.trim() };
    try {
      await store.writeSettings({
        path: { ...path, reflections: { ...path?.reflections, [project.key]: entry } },
      });
    } catch {
      fail(true);
    } finally {
      save(false);
    }
  }
  return (
    <details className="path-review" open={open}>
      <summary>
        {project.done ? <Icon name="check" /> : <Icon name="ear" />}
        {project.title}
        <Icon name="next" size={16} />
      </summary>
      <p>{project.task}</p>
      <label>
        {project.listen}
        <textarea
          rows={3}
          placeholder="One observation to take into practice…"
          value={text}
          maxLength={1200}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <div className="path-controls">
        <select
          aria-label="Feedback from"
          value={source}
          onChange={(e) => setSource(e.target.value as Reflection['source'])}
        >
          <option value="self">My own review</option>
          <option value="listener">Listener feedback</option>
          <option value="teacher">Teacher feedback</option>
        </select>
        <button
          disabled={saving || !text.trim() || !edited}
          onClick={() => void submit()}
        >
          {saving ? 'Saving…' : edited ? 'Save reflection' : 'Saved'}
        </button>
      </div>
      {error && <p role="alert">Couldn’t save this reflection. Try again.</p>}
    </details>
  );
}

function LessonRow({
  lesson,
  map,
  stage,
}: {
  lesson: Lesson;
  map: Journey;
  stage: StageProgress;
}) {
  const [open, expand] = useState(false);
  const count = lesson.studies.filter((_, i) =>
    map.completed.has(studyKey(lesson, i))
  ).length;
  const done = count === lesson.studies.length;
  const focused = !stage.tune && stage.next?.lesson === lesson;
  const index = studyAt(stage, lesson);
  return (
    <div className="path-lesson" data-next={focused} data-done={done}>
      <div className="path-row">
        <span className="path-token">
          {done ? (
            <Icon name="check" size={16} />
          ) : (
            stage.stage.lessons.indexOf(lesson) + 1
          )}
        </span>
        <a href={studyUrl(lesson, index)}>
          <strong>{lesson.title}</strong>
          <small>
            {subjects[lesson.kind]} · {count} of {lesson.studies.length} studies
          </small>
        </a>
        <button
          onClick={() => expand(!open)}
          aria-expanded={open}
          aria-label={(open ? 'Hide' : 'Show') + ' studies for ' + lesson.title}
        >
          <Icon name="next" size={17} />
        </button>
      </div>
      {open && (
        <div className="path-studies">
          <p>{lesson.cue}</p>
          {(lesson.kind === 'chord' || lesson.kind === 'time') && (
            <a
              className="text-link"
              href={'#/theory?lesson=' + (lesson.kind === 'time' ? 'pulse' : 'triad')}
            >
              Explore the theory <Icon name="arrow" size={15} />
            </a>
          )}
          {lesson.kind === 'ear' && (
            <a className="text-link" href="#/ear">
              Practise playing by ear <Icon name="arrow" size={15} />
            </a>
          )}
          {lesson.kind === 'read' && (
            <a className="text-link" href="#/reading">
              Practise a new score <Icon name="arrow" size={15} />
            </a>
          )}
          {lesson.studies.map((study, i) => {
            const key = studyKey(lesson, i);
            const latest = map.latest.get(key);
            return (
              <a key={key} href={studyUrl(lesson, i)}>
                <span>
                  {study.title}
                  <small>
                    {study.bpm ? study.bpm + ' bpm' : 'At your pace'}
                    {latest?.result === 'retry' ? ' · Try again' : ''}
                  </small>
                </span>
                <Icon name={map.completed.has(key) ? 'check' : 'play'} size={15} />
              </a>
            );
          })}
          {lesson.node && !!itemsForNode(lesson.node).length && (
            <a href={'#/free?deck=' + lesson.node} className="text-link">
              Extra drill · {nodeName(lesson.node)} <Icon name="arrow" size={15} />
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function Overview({
  map,
  selected,
  review,
}: {
  map: Journey;
  selected: StageProgress;
  review?: number;
}) {
  const { stage, number, next, tune, done, cleared, total } = selected;
  const current = map.active === selected;
  const [error, fail] = useState(false);
  const [busy, save] = useState(false);
  const { settings } = useProgressStore();
  const intro = settings.firstSession?.profile;
  const manual = map.picked >= 0;
  const reminder = map.due;
  const previous = next && map.latest.get(studyKey(next.lesson, next.index));
  async function pick(start?: string) {
    fail(false);
    save(true);
    try {
      await store.writeSettings({ path: { ...store.settings.path, start } });
      window.location.hash = '/path';
    } catch {
      fail(true);
    } finally {
      save(false);
    }
  }
  const go = done
    ? map.finished
      ? '#/daily'
      : stageUrl(map.active.stage)
    : selected.url;
  const title = done
    ? map.finished
      ? 'Return to practice'
      : 'Continue your path'
    : selected.title;
  const cta = done
    ? title
    : next || tune
      ? ((tune ? tune.attempts.length : previous) ? 'Resume' : 'Start') + ' · ' + title
      : title;
  const isProject = review !== undefined && selected.projects[review];
  return (
    <div className="curriculum">
      <div className="section-head">
        <h1>Learning path</h1>
        <a className="text-link" href="#/reading">
          <Icon name="song" size={17} /> Sight-reading
        </a>
        <a className="text-link" href="#/ear">
          <Icon name="ear" size={17} /> Ear training
        </a>
        <a className="text-link" href="#/theory">
          <Icon name="piano" size={17} /> Music theory
        </a>
        <a className="text-link" href="#/technique">
          <Icon name="piano" size={16} /> Technique
        </a>
        <a className="text-link" href="#/musicality">
          <Icon name="waveform" size={16} /> Musicality
        </a>
        <a className="text-link" href="#/improv">
          <Icon name="sparkle" size={17} /> Improvisation
        </a>
        <a className="text-link" href="#/roadmap">
          Roadmap
        </a>
        <details className="path-about">
          <summary>How it works</summary>
          <div>
            <strong>
              {manual
                ? 'You chose your starting stage.'
                : intro && !intro.preview
                  ? 'Your first session suggested stage ' + (map.start + 1) + '.'
                  : 'Start at the beginning or pick a stage.'}
            </strong>
            <p>
              Play a study with guides, then pass its check on MIDI. Each lesson leads
              into a tune or two. Complete the stage’s music and reflections to move on.
              Your next study and reviews appear in daily warm-ups.
            </p>
            <p>
              Browse any stage. Changing your starting point keeps every saved take. Your
              preview on screen stays unsaved.
            </p>
            <p>
              MIDI checks pitches, timing and selected releases. Ask a teacher to review
              movement, expression and pedalling on an appropriate piano. Completing this
              path records your work without certifying a level.
            </p>
            {manual ? (
              <button disabled={busy} onClick={() => void pick()}>
                Use suggested start
              </button>
            ) : (
              <a href={intro ? '#/fingerprint' : '#/first'} className="text-link">
                {intro ? 'View assessment' : 'Find my starting point'}{' '}
                <Icon name="arrow" size={16} />
              </a>
            )}
          </div>
        </details>
      </div>
      <label className="path-mobile">
        View stage
        <select
          value={stage.id}
          onChange={(e) => {
            window.location.hash = '/path?stage=' + e.target.value;
          }}
        >
          {map.stages.map((p) => (
            <option key={p.stage.id} value={p.stage.id}>
              {p.number + 1} · {p.stage.level}
              {p === map.active ? ' · Current' : ''}
            </option>
          ))}
        </select>
      </label>
      <section className="path-hero" style={artwork(stage.pieces[0] ?? 'after-hours')}>
        <div className="date-line">
          {stageNumber(number)} · {stage.level}
        </div>
        <h2>{stage.title}</h2>
        <p>{stage.goal}</p>
        <div className="path-controls">
          {isProject ? (
            <a href={stageUrl(stage)} className="action primary">
              <Icon name="previous" size={16} /> Back to stage
            </a>
          ) : (
            <a className="action primary" href={go}>
              {cta} <Icon name="arrow" size={16} />
            </a>
          )}
          {!current && !done && (
            <button disabled={busy} onClick={() => void pick(stage.id)}>
              Make this my start
            </button>
          )}
          {!current && (
            <a className="text-link" href="#/path">
              My stage
            </a>
          )}
        </div>
        {error && <p role="alert">Couldn’t save that change. Try again.</p>}
        <div className="path-count">
          <div>
            <i style={{ width: (100 * cleared) / total + '%' }} />
          </div>
          {done ? 'Stage complete' : cleared + ' of ' + total + ' steps'}
        </div>
      </section>
      {isProject && (
        <section className="path-box" key={isProject.key}>
          <div className="date-line">Performance review</div>
          <Project project={isProject} open />
        </section>
      )}
      <div className="path-columns">
        <div className="path-body">
          <section className="path-box">
            <div className="section-head">
              <h2>Lessons</h2>
              <small>One study at a time</small>
            </div>
            {stage.lessons.map((lesson) => (
              <LessonRow key={lesson.id} lesson={lesson} stage={selected} map={map} />
            ))}
          </section>
          {selected.tunes.length > 0 && (
            <section className="path-box path-tunes">
              <div className="section-head">
                <h2>Tunes</h2>
                <a className="text-link" href="#/tunes">
                  Tune book <Icon name="arrow" size={15} />
                </a>
              </div>
              <p>
                {selected.optional
                  ? 'You’re past this stage. Play these for fun or for practice.'
                  : 'Each one puts a lesson to use. Learn them in order or pick a favourite.'}
              </p>
              {selected.tunes.map((t) => (
                <TuneRow
                  key={t.tune.id}
                  progress={t}
                  next={t === (tune ?? selected.tunes.find((p) => !p.passed))}
                />
              ))}
            </section>
          )}
          <section className="path-box">
            <div className="section-head">
              <h2>{stage.pieces.length ? 'Play it in music' : 'Recital portfolio'}</h2>
              <Icon name="song" />
            </div>
            <p>{stage.brief}</p>
            {selected.pieces.map((p) => (
              <a key={p.id} className="path-piece" href={p.url}>
                <img alt="" src={'/' + p.id + '.svg'} />
                <span>
                  <strong>{p.title}</strong>
                  <small>{p.done ? 'Played through' : p.detail}</small>
                </span>
                <Icon name={p.done ? 'check' : 'arrow'} size={17} />
              </a>
            ))}
            {selected.projects.length > 0 && (
              <small>
                Use your own score for outside repertoire. Feedback is recorded as your
                reflection.
              </small>
            )}
            {selected.projects.map((p, i) =>
              i === review ? null : <Project key={p.key} project={p} open={false} />
            )}
          </section>
          {current && reminder && (
            <a className="text-link" href={studyUrl(reminder.lesson, reminder.index)}>
              <Icon name="repeat" size={16} />
              Quick review · {reminder.lesson.title} <Icon name="arrow" size={15} />
            </a>
          )}
        </div>
        <section className="path-box path-menu">
          <h2>All stages</h2>
          {map.stages.map((p) => (
            <a
              key={p.stage.id}
              href={stageUrl(p.stage)}
              aria-current={selected === p ? 'page' : undefined}
            >
              <span>
                {p.done ? (
                  <Icon name="check" size={14} />
                ) : (
                  String(p.number + 1).padStart(2, '0')
                )}
              </span>
              {p.stage.level}
              {p === map.active && !map.finished && <small>Now</small>}
            </a>
          ))}
          <p>Explore freely. Only “Make this my start” changes your starting point.</p>
        </section>
      </div>
    </div>
  );
}

export default function Path({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const now = usePracticeTime();
  const visitRef = useRef<string | undefined>(undefined);
  const lesson = lessons.find((l) => l.id === query.get('study'));
  if (lesson) {
    const part = Number(query.get('part')) - 1;
    const index = Number.isInteger(part) && lesson.studies[part] ? part : 0;
    return (
      <Studio
        key={studyKey(lesson, index)}
        lesson={lesson}
        index={index}
        visitRef={visitRef}
      />
    );
  }
  const map = journey(s.settings, s.sessions, now);
  const selected =
    map.stages.find((p) => p.stage.id === query.get('stage')) ?? map.active;
  return (
    <Overview
      key={selected.stage.id}
      map={map}
      selected={selected}
      review={query.has('review') ? Number(query.get('review')) : undefined}
    />
  );
}
