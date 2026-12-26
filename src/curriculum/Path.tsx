import { lazy, Suspense, useState, useRef } from 'react';
import { TuneRow } from '../book/Book.tsx';
import Icon from '../Icon.tsx';
import { store, useProgressStore } from '../store/index.ts';
import { artwork } from '../song/catalog.ts';
import { isEdition } from '../song/editions/index.ts';
import { hoursFor } from '../lesson/hours.ts';
import { isTaught, setPieces } from '../lesson/pieces/index.ts';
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
import { nextCue } from './sequence.ts';
import Studio from './Studio.tsx';
import './path.css';
import { isStageSong } from './stagePiece.ts';
import { SkillsLink } from '../mastery/SkillMap.tsx';
import { progression, type Progression } from '../mastery/progression.ts';
import { StageFinish } from '../mastery/Checkpoint.tsx';
import ProgrammeLink from '../recital/Link.tsx';
import { findWork, workUrl, programmes } from '../recital/programmes.ts';
const Programme = lazy(() => import('../recital/Programme.tsx'));
const StagePlayer = lazy(() => import('./StagePlayer.tsx'));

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

/** For people who already play. The placement can’t hear past stage 3. */
function Choose({ map }: { map: Journey }) {
  const [error, fail] = useState(false);
  const [busy, save] = useState(false);
  function pick(start: string) {
    fail(false);
    save(true);
    store
      .writeSettings({ path: { ...store.settings.path, start } })
      .then(() => window.location.replace('#/path'))
      .catch(() => {
        fail(true);
        save(false);
      });
  }
  return (
    <div className="curriculum path-choose">
      <h1>Where are you now?</h1>
      <a className="text-link" href="#/roadmap?skills">
        Check each skill separately <Icon name="arrow" size={16} />
      </a>
      <p>
        Pick the last line that’s true for you. You can change it any time, and earlier
        stages stay open.
      </p>
      {error && <p role="alert">Couldn’t save that. Try again.</p>}
      <ol>
        {map.stages.map(({ stage, number }) => (
          <li key={stage.id}>
            <button
              disabled={busy}
              aria-current={map.picked === number ? 'true' : undefined}
              onClick={() => pick(stage.id)}
            >
              <span>{number + 1}</span>
              <span>
                <strong>{stage.fits}</strong>
                <small>
                  {stage.level} · {stage.title}
                </small>
              </span>
              <Icon name={map.picked === number ? 'check' : 'arrow'} size={18} />
            </button>
          </li>
        ))}
      </ol>
      <a className="text-link" href="#/first">
        Not sure? Play for five minutes and find out <Icon name="arrow" size={15} />
      </a>
    </div>
  );
}

function Overview({
  route,
  selected,
  review,
}: {
  route: Progression;
  selected: StageProgress;
  review?: number;
}) {
  const { stage, number, next, tune, done, cleared, total } = selected;
  const map = route.path;
  const current = route.focus === selected;
  const [error, fail] = useState(false);
  const [busy, save] = useState(false);
  const { settings } = useProgressStore();
  const intro = settings.firstSession?.profile;
  const manual = map.picked >= 0;
  const reminder = map.due;
  const now = usePracticeTime();
  const check = route.at(selected);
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
  const title = selected.title;
  const cta =
    next || tune
      ? ((tune ? tune.attempts.length : previous) ? 'Resume' : 'Start') + ' · ' + title
      : selected.check
        ? (selected.check.started ? 'Resume · ' : 'Start · ') + title
        : title;
  const isProject = review !== undefined && selected.projects[review];
  const upper = stage.pieces.some(isTaught);
  const hours = upper
    ? hoursFor(setPieces[stage.id as keyof typeof setPieces].map((p) => p.level))
    : 0;
  return (
    <div className="curriculum">
      <div className="section-head">
        <h1>Learning path</h1>
        <details name="path-help" className="path-about path-explore">
          <summary>Explore</summary>
          <div>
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
            <a className="text-link" href="#/diploma">
              Diploma
            </a>
            <a className="text-link" href="#/musicality?expression">
              Expressive mastery
            </a>
            <a className="text-link" href="#/artistry">
              Independent artistry
            </a>
            <a className="text-link" href="#/musicianship">
              Advanced musicianship
            </a>
            <a className="text-link" href="#/musicianship?professional">
              Professional musicianship
            </a>
            <a className="text-link" href="#/ensemble">
              Ensemble playing
            </a>
            <a className="text-link" href="#/live">
              Live performance
            </a>
            <a className="text-link" href="#/concert">
              Concert readiness
            </a>
            <a className="text-link" href="#/independence">
              Concert-level independence
            </a>
            <a className="text-link" href="#/roadmap">
              Roadmap
            </a>
          </div>
        </details>
        <details name="path-help" className="path-about">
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
              Tap Practise for one step at a time. Learn with guides, then check your
              playing on MIDI without key lights. The coach brings the stage piece into
              practice when you’re ready and remembers where you stopped.
            </p>
            <p>
              Browse any stage. Changing your starting point keeps every saved take. Your
              preview on screen stays unsaved.{' '}
              <a href="#/path?choose">Choose your stage</a>
            </p>
            <p>
              MIDI checks pitches, timing and selected releases. Ask a teacher to review
              movement, expression and pedalling on an appropriate piano. After Level 10,
              the Diploma studio pairs concert works with live reviews.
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
              {p === route.focus ? ' · Current' : ''}
            </option>
          ))}
        </select>
      </label>
      {done && !isProject ? (
        <StageFinish check={check} route={route} now={now} />
      ) : (
        <>
          <section
            className="path-hero"
            style={artwork(stage.art ?? stage.pieces[0] ?? 'after-hours')}
          >
            <div className="date-line">
              {stageNumber(number)} · {stage.level}
            </div>
            <h2>{stage.title}</h2>
            <p>{nextCue(map, selected)}</p>
            <div className="path-controls">
              {isProject ? (
                <a href={stageUrl(stage)} className="action primary">
                  <Icon name="previous" size={16} /> Back to stage
                </a>
              ) : (
                <a className="action primary" href={selected.url}>
                  {cta} <Icon name="arrow" size={16} />
                </a>
              )}
              {!current && !done && map.active !== selected && (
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
              {done ? 'Lessons complete' : cleared + ' of ' + total + ' steps'}
            </div>
          </section>
          <ProgrammeLink programme={check.programme} />
          <SkillsLink check={check} />
        </>
      )}
      {route.pending &&
        route.pending.stage !== selected &&
        route.pending.waiting.length > 0 && (
          <a href={stageUrl(route.pending.stage.stage)} className="text-link">
            Stage {route.pending.stage.number + 1} · See checks for later{' '}
            <Icon name="arrow" size={15} />
          </a>
        )}
      {isProject && (
        <section className="path-box" key={isProject.key}>
          <div className="date-line">Performance review</div>
          <Project project={isProject} open />
        </section>
      )}
      <div className="path-columns">
        <div className="path-body">
          {stage.id === 'virtuoso' && !done && (
            <a className="text-link" href="#/diploma">
              After Level 10 · Diploma studio <Icon name="arrow" size={16} />
            </a>
          )}
          {upper && (
            <section className="path-box path-tunes">
              <div className="section-head">
                <h2>Set pieces</h2>
                <a className="text-link" href="#/piece">
                  All set pieces <Icon name="arrow" size={15} />
                </a>
              </div>
              <p>{stage.brief}</p>
              {selected.pieces.map((p) => (
                <a
                  key={p.id}
                  className="tune-row"
                  href={p.url}
                  data-done={p.done}
                  data-next={!next && p === selected.pieces.find((q) => !q.done)}
                >
                  <span className="tune-mark">
                    <Icon name={p.done ? 'check' : 'song'} size={15} />
                  </span>
                  <span>
                    <strong>{p.title}</strong>
                    <small>{p.detail}</small>
                  </span>
                  <Icon name="arrow" size={16} />
                </a>
              ))}
              <p>
                Stages like this usually take around {hours} hours of practice.{' '}
                <a className="text-link" href="#/planner">
                  See what that means for you
                </a>
              </p>
            </section>
          )}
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
          {!upper && (
            <section className="path-box">
              <div className="section-head">
                <h2>Play it in music</h2>
                <Icon name="song" />
              </div>
              <p>{stage.brief}</p>
              {selected.pieces.map((p) => (
                <a key={p.id} className="path-piece" href={p.url}>
                  {isEdition(p.id) ? (
                    <Icon name="song" size={26} />
                  ) : (
                    <img alt="" src={'/' + p.id + '.svg'} />
                  )}
                  <span>
                    <strong>{p.title}</strong>
                    <small>{p.detail}</small>
                  </span>
                  <Icon name={p.done ? 'check' : 'arrow'} size={17} />
                </a>
              ))}
            </section>
          )}
          {selected.projects.length > 0 && (
            <section className="path-box">
              <div className="section-head">
                <h2>With a listener</h2>
                <small>Optional</small>
              </div>
              <p>
                The app can’t hear tone or phrasing. Try these with a teacher or a friend
                and write down what they say.
              </p>
              {selected.projects.map((p, i) =>
                i === review ? null : <Project key={p.key} project={p} open={false} />
              )}
            </section>
          )}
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
                {p.done && route.at(p).complete ? (
                  <Icon name="check" size={14} />
                ) : (
                  String(p.number + 1).padStart(2, '0')
                )}
              </span>
              {p.stage.level}
              {p === route.focus && !route.ready ? (
                <small>Now</small>
              ) : (
                p.done && !route.at(p).complete && <small>Lessons done</small>
              )}
            </a>
          ))}
          <a href="#/diploma">
            <span>
              <Icon name="song" size={14} />
            </span>
            Diploma studio
          </a>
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
  if (query.has('perform')) {
    const requested = Number(query.get('perform')) - 1;
    return (
      <Suspense fallback={<p role="status">Opening your programme…</p>}>
        <Programme
          key={query.toString()}
          index={programmes[requested] ? requested : map.active.number}
          query={query}
          now={now}
        />
      </Suspense>
    );
  }
  const song = query.get('piece');
  if (isStageSong(song)) {
    const stage = map.stages.find((p) => p.stage.pieces.includes(song))!;
    const work = findWork(song)!;
    const concert = query.has('programme');
    return (
      <div className="stage-room">
        <a className="text-link" href={concert ? workUrl(work) : stageUrl(stage.stage)}>
          <Icon name="previous" size={16} />
          Stage {stage.number + 1} · {concert ? 'My performance' : stage.stage.title}
        </a>
        <Suspense fallback={<p role="status">Opening your music…</p>}>
          <StagePlayer
            key={song + query.toString()}
            wholeMelody={concert}
            id={song}
            startCheck={query.has('check')}
            after={
              <a className="action primary" href={workUrl(work)}>
                Prepare my performance <Icon name="arrow" size={15} />
              </a>
            }
          />
        </Suspense>
      </div>
    );
  }
  if (query.has('choose')) return <Choose map={map} />;
  const route = progression(s.settings, s.sessions, now, map);
  const selected =
    map.stages.find((p) => p.stage.id === query.get('stage')) ?? route.focus;
  return (
    <Overview
      key={selected.stage.id}
      route={route}
      selected={selected}
      review={query.has('review') ? Number(query.get('review')) : undefined}
    />
  );
}
