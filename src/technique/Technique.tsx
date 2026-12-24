import { entryFor } from '../curriculum/entry.ts';
import { useMemo, useState, useRef } from 'react';
import { useProgressStore, store } from '../store/index.ts';
import { useMidiState } from '../midi.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { useAudition } from '../song/useAudition.ts';
import Icon from '../Icon.tsx';
import {
  lessons,
  chapters,
  projects,
  movementFor,
  url,
  detail,
  byId,
  lab,
  type Lesson,
} from './course.ts';
import {
  techniquePlan,
  progressFor,
  comfortable,
  type Progress,
  type TechniqueState,
} from './plan.ts';
import {
  sample,
  defaults,
  families,
  hands,
  pretty,
  handLabel,
  rootsFor,
  patternId,
  type Options,
  type Family,
} from './music.ts';
import { sourceBar, prepReturn } from './passage.ts';
import { barUrl } from '../song/skills/progress.ts';
import { piece } from '../song/catalog.ts';
import { StudioMenu, Coaching } from './Studio.tsx';
import Hands, { Seat } from './Hands.tsx';
import Movement from './Movement.tsx';
import Endurance from './Endurance.tsx';
import { forLesson, movementUrl } from './movement.ts';
import Session, { Apply } from './Session.tsx';
import './technique.css';

function MapView({ progress, next }: { progress: Progress[]; next: Lesson }) {
  const [search, type] = useState('');
  const query = normalise(search);
  return (
    <>
      <h1>Technique path</h1>
      <p>
        Choose any lesson. A comfortable, independent MIDI check earns a pass. Return on
        another day to keep it fresh.
      </p>
      <input
        type="search"
        aria-label="Find a technique lesson"
        placeholder="Find a lesson, e.g. thumb or trill"
        value={search}
        onChange={(e) => type(e.target.value)}
      />
      {!progress.some((p) => matches(p.lesson, query)) && (
        <p>No matching lesson. Try a hand or movement.</p>
      )}
      {chapters.map(([name, goal], i) => {
        const group = progress.filter((p) => p.lesson.chapter === i);
        const items = group.filter((p) => matches(p.lesson, query));
        if (!items.length) return null;
        return (
          <details
            key={name}
            className="tc-map"
            open={query !== '' || next.chapter === i}
          >
            <summary>
              <span className="tc-count">{i + 1}</span>
              <b>{name}</b>
              <small>
                {group.filter((p) => p.done).length} / {group.length}
              </small>
              <Icon name="next" />
            </summary>
            <p>{goal}</p>
            {items.map(({ lesson: l, done, retry, days, overdue }) => (
              <a key={l.id} href={url(l)} aria-current={l === next ? 'step' : undefined}>
                <span>
                  {l.title}
                  <small>
                    {detail(l)} · {l.exercise.bpm ? l.exercise.bpm + ' bpm' : 'Own pace'}
                  </small>
                </span>
                <small>
                  {retry
                    ? 'Revisit'
                    : overdue >= 0
                      ? 'Review'
                      : done
                        ? days === 1
                          ? 'Passed'
                          : days + ' days'
                        : l === next
                          ? 'Next'
                          : 'Open'}
                </small>
                <Icon name={done ? 'check' : 'arrow'} size={16} />
              </a>
            ))}
          </details>
        );
      })}
    </>
  );
}
const normalise = (s: string) =>
  s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
function matches(l: Lesson, q: string) {
  return normalise(
    [
      chapters[l.chapter]![0],
      l.title,
      l.focus,
      l.exercise.title,
      l.studio?.unit.why ?? '',
      l.studio?.unit.move ?? '',
      l.studio?.study.pulse ?? '',
      l.studio?.unit.project.song.replaceAll('-', ' ') ?? '',
      detail(l),
      ['elise', 'repeat', 'bass', 'chromatic', 'elise-flight'].includes(l.id)
        ? 'Für Elise'
        : '',
    ].join(' ')
  ).includes(q);
}
function Setup({ lesson }: { lesson: Lesson }) {
  return (
    <details className="tc-map tc-setup">
      <summary>
        <Icon name="sliders" />
        <b>Bench, hands & movement</b>
        <Icon name="next" />
      </summary>
      <p>
        <strong>Try this first</strong> · {movementFor(lesson)}
      </p>
      <a className="text-link" href={movementUrl(forLesson(lesson).id)}>
        Movement coach · {forLesson(lesson).title}
        <Icon name="arrow" size={15} />
      </a>
      <div className="tc-posture">
        <Seat />
        <div>
          <h3>Start with room to move</h3>
          <p>
            Face the middle of the keys. Support both feet. Adjust the seat until your
            elbows are close to key height.
          </p>
          <p>
            Let your shoulders settle. Bring your hands to the piano with a gentle curve.
            Let your forearm follow the hand when it moves sideways.
          </p>
        </div>
      </div>
      <div className="tc-posture">
        <Hands hand="Both" guide={{ left: '1', right: '1' }} />
        <div>
          <h3>Find your fingers</h3>
          <p>
            In both hands, start at the thumb. Count 1 thumb, 2 index, 3 middle, 4 ring, 5
            little finger.
          </p>
          <p>
            Try the movement in the air first. Use a fingering that fits comfortably. A
            teacher can check the motion with you.
          </p>
        </div>
      </div>
      <p>
        Take regular breaks. Stop if you feel pain. Ask a qualified health professional
        about persistent symptoms.
      </p>
    </details>
  );
}
function Lab({ o, plan }: { o: Options; plan: ReturnType<typeof techniquePlan> }) {
  const select = (patch: Partial<Options>) => {
    const settings = { ...o, ...patch };
    const keys = rootsFor(settings.family);
    if (!keys.includes(settings.root)) settings.root = keys[0]!;
    window.location.hash = url(lab(settings));
  };
  const keys = rootsFor(o.family);
  const done = keys.filter((root) =>
    plan.all.some(
      (a) => a.technique.lesson === patternId({ ...o, root }) && comfortable(a)
    )
  );
  return (
    <section className="tc-panel">
      <div className="tc-row tc-between">
        <h3>Scales & arpeggios</h3>
        <small>{done.length} / 12 keys at this setting</small>
      </div>
      <div className="tc-selects">
        <label>
          Pattern
          <select
            value={o.family}
            onChange={(e) => select({ family: e.target.value as Family })}
          >
            {families.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          Hand
          <select
            value={o.hand}
            onChange={(e) => select({ hand: e.target.value as Options['hand'] })}
          >
            {hands.map((h) => (
              <option key={h} value={h}>
                {handLabel(h)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Range
          <select
            value={o.octaves}
            onChange={(e) =>
              select({ octaves: Number(e.target.value) as Options['octaves'] })
            }
          >
            <option value={1}>1 octave</option>
            <option value={2}>2 octaves</option>
          </select>
        </label>
        <label>
          Notes per beat
          <select
            value={o.division}
            onChange={(e) =>
              select({ division: Number(e.target.value) as Options['division'] })
            }
          >
            {[1, 2, 4].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="tc-keys">
        {keys.map((k) => (
          <button key={k} aria-pressed={k === o.root} onClick={() => select({ root: k })}>
            {pretty(k)}
            {done.includes(k) && <Icon name="check" size={12} />}
          </button>
        ))}
      </div>
      {o.family === 'Melodic minor' && (
        <small>
          Raise the sixth and seventh on the way up. Return using natural minor.
        </small>
      )}
    </section>
  );
}
function Reflection({
  lesson,
  settings,
  save,
}: {
  lesson: Lesson;
  settings: TechniqueState;
  save: (patch: TechniqueState) => Promise<boolean>;
}) {
  const current = settings.reflections?.[lesson.id];
  const [text, type] = useState(current?.text ?? '');
  const [teacher, choose] = useState(current?.source === 'teacher');
  const [saving, wait] = useState(false);
  const [saved, report] = useState(false);
  async function submit() {
    if (!text.trim() || saving) return;
    wait(true);
    const ok = await save({
      reflections: {
        ...settings.reflections,
        [lesson.id]: {
          text: text.trim(),
          ts: Date.now(),
          source: teacher ? 'teacher' : 'self',
        },
      },
    });
    report(ok);
    wait(false);
  }
  return (
    <details className="tc-map">
      <summary>
        <Icon name="ear" />
        <b>
          {current
            ? 'Movement note · ' + (current.source === 'teacher' ? 'Teacher' : 'Me')
            : 'Add a movement note'}
        </b>
        <Icon name="next" />
      </summary>
      <div className="tc-grid">
        <p>{lesson.check}</p>
        <textarea
          aria-label="Movement note"
          maxLength={420}
          placeholder="One thing to remember next time"
          value={text}
          onChange={(e) => {
            type(e.target.value);
            report(false);
          }}
        />
        <div className="tc-row">
          <label>
            <input
              type="checkbox"
              checked={teacher}
              onChange={(e) => {
                choose(e.target.checked);
                report(false);
              }}
            />{' '}
            From my teacher
          </label>
          <button disabled={saving || !text.trim()} onClick={() => void submit()}>
            {saving ? 'Saving…' : saved ? 'Saved' : 'Save note'}
          </button>
        </div>
      </div>
    </details>
  );
}
export default function Technique({ query }: { query: URLSearchParams }) {
  const { settings, sessions } = useProgressStore();
  const device = useMidiState();
  const clock = usePracticeTime();
  const [updated, refresh] = useState(0);
  const now = Math.max(clock, updated);
  const from = entryFor(settings, 'technique');
  const plan = useMemo(
    () => techniquePlan(sessions, now, settings.technique, from),
    [sessions, now, settings.technique, from]
  );
  const state = settings.technique ?? {};
  const { busy, prepare, issue, listenScore, listening, stop } = useAudition();
  const visit = useRef<string | undefined>(undefined);
  const map = query.has('lessons');
  const endurance = query.has('endurance');
  const [playing, enter] = useState<{ lesson: Lesson; preview: boolean }>();
  const [error, fail] = useState('');
  const [restUntil, rest] = useState(0);
  const resting = plan.pause || restUntil > now;
  const studio = plan.progress.filter((p) => p.lesson.studio);
  const suggested =
    plan.pinned ??
    studio
      .filter((p) => p.last && (!p.done || p.retry))
      .sort((a, b) => b.last!.ts - a.last!.ts)[0] ??
    studio.find((p) => p.overdue >= 0) ??
    studio.find((p) => !p.done) ??
    studio[0]!;
  const picked =
    byId(query.get('lesson')) ??
    (query.has('advanced') ? suggested.lesson : undefined) ??
    (query.has('keys') ? (plan.lab ?? lab(defaults)) : undefined);
  const l = picked ?? plan.next.lesson;
  const p = progressFor(l, plan.all, now);
  const ex = l.exercise;
  const source = l.studio ? sourceBar(query) : undefined;
  const returnTo = prepReturn(l, query);
  const first = l === lessons[0] && !p.done;
  const position = lessons.indexOf(l);
  const keyPractice = !!l.options;
  const note = state.reflections?.[l.id];
  const intro = l.studio
    ? (p.retry
        ? 'Revisit'
        : p.done
          ? 'Review'
          : 'Study ' + (l.studio.stage + 1) + ' of 3') +
      ' · ' +
      l.studio.unit.title
    : keyPractice
      ? 'Practice room'
      : (p.retry
          ? 'Revisit'
          : p.overdue >= 0
            ? 'Review'
            : p.done
              ? 'Passed'
              : 'Lesson ' + (position + 1) + ' of ' + lessons.length) +
        ' · ' +
        chapters[l.chapter]![0];
  async function start(preview: boolean) {
    if (!(await prepare(preview))) return;
    enter({ lesson: l, preview });
    window.scrollTo(0, 0);
  }
  async function save(patch: TechniqueState) {
    fail('');
    try {
      await store.writeSettings({
        technique: { ...store.settings.technique, ...patch },
        ...(patch.daily === true && store.settings.musicality?.daily === true
          ? { musicality: { ...store.settings.musicality, daily: undefined } }
          : {}),
      });
      refresh(Date.now());
      return true;
    } catch {
      fail('Couldn’t save. Please try again.');
      return false;
    }
  }
  if (query.has('movement')) return <Movement id={query.get('movement')} />;
  if (playing)
    return (
      <Session
        lesson={playing.lesson}
        preview={playing.preview}
        source={source}
        returnTo={returnTo}
        visitRef={visit}
        leave={(_, halt) => {
          enter(undefined);
          refresh(Date.now());
          if (halt) rest(new Date().setHours(24, 0, 0, 0));
          window.scrollTo(0, 0);
        }}
      />
    );
  const header = (
    <div className="tc-row tc-between">
      <a
        className="text-link"
        href={returnTo?.href ?? (source ? barUrl(source) : '#/path')}
      >
        <Icon name="previous" size={15} />{' '}
        {returnTo
          ? 'Back to ' + returnTo.title
          : source
            ? piece(source.song).title + ' · Bar ' + source.bar
            : 'Piano path'}
      </a>
      <div className="tc-row tc-tabs">
        <a
          href={
            l.studio
              ? url(
                  plan.progress.find((item) => !item.lesson.studio && !item.done)
                    ?.lesson ?? lessons[0]!
                )
              : '#/technique'
          }
          aria-current={
            !map && !endurance && !keyPractice && !l.studio ? 'page' : undefined
          }
        >
          Technique
        </a>
        <a
          href="#/technique?advanced"
          aria-current={!map && !endurance && l.studio ? 'page' : undefined}
        >
          Advanced
        </a>
        <a href="#/technique?endurance" aria-current={endurance ? 'page' : undefined}>
          Endurance
        </a>
        <a href="#/technique?movement">Movement</a>
        <a href="#/technique?lessons" aria-current={map ? 'page' : undefined}>
          All lessons
        </a>
        <a href="#/technique?keys" aria-current={keyPractice ? 'page' : undefined}>
          Scales<span className="tx-tab-tail">&nbsp;&amp; arpeggios</span>
        </a>
      </div>
    </div>
  );
  if (endurance) return <Endurance header={header} />;
  return (
    <section className={'tc tc-home' + (!map && l.studio ? ' tx-home' : '')}>
      {header}
      {map ? (
        <MapView progress={plan.progress} next={plan.next.lesson} />
      ) : (
        <>
          {l.studio ? (
            <StudioMenu progress={plan.progress} current={p} source={source} />
          ) : (
            <div className="tc-row tc-between tc-heading">
              <h1>{keyPractice ? 'Practice room' : 'Technique'}</h1>
              <a className="tc-progress" href="#/technique?lessons">
                <span>
                  {plan.completed} of {lessons.length} passed
                </span>
                <progress value={plan.completed} max={lessons.length} />
              </a>
            </div>
          )}
          {l.options && <Lab o={l.options} plan={plan} />}
          <section className="tc-hero">
            <div className="tc-copy">
              <small className="tc-label">{intro}</small>
              <h2>{resting ? 'Give your hands a rest' : l.title}</h2>
              <p>
                {resting
                  ? 'Skip playing today if you’re in pain. Come back when comfortable.'
                  : l.focus}
              </p>
              {l.studio && !resting && (
                <div className="tx-aim">
                  {p.speed} bpm <i /> {l.studio.study.pulse} <i /> {ex.steps.length}{' '}
                  changes
                </div>
              )}
              {!resting && (
                <div className="tc-row">
                  <button
                    disabled={busy}
                    className="primary"
                    onClick={() => void start(!device.connectedInput)}
                  >
                    <Icon name="play" size={16} />
                    {busy
                      ? 'Preparing…'
                      : device.connectedInput
                        ? 'Start on MIDI'
                        : 'Try on screen'}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void listenScore(
                        projects[l.chapter]?.song ?? 'fur-elise',
                        sample(ex, p.speed)
                      )
                    }
                  >
                    <Icon name={listening ? 'pause' : 'sound'} size={17} />
                    {listening ? 'Stop' : 'Hear it'}
                  </button>
                </div>
              )}
              {!resting && !device.connectedInput && (
                <button
                  className="quiet tc-connect"
                  disabled={busy}
                  onClick={() => void start(false)}
                >
                  <Icon name="cable" size={15} />
                  Connect MIDI to save & check timing
                </button>
              )}
              {resting && (
                <a className="text-link" href="#/portfolio">
                  Listen to earlier takes <Icon name="arrow" />
                </a>
              )}
              {(error || issue) && <p role="alert">{issue || error}</p>}
            </div>
            <div className="tc-art">
              <Hands hand={ex.hand} guide={ex.fingers[0]} />
              <span>{detail(l)}</span>
            </div>
          </section>
          {l.studio && (
            <Coaching
              source={source}
              current={p}
              pinned={plan.pinned?.lesson === l}
              daily={state.daily}
              save={save}
              resting={resting}
            />
          )}
          {first && !resting && (
            <div className="tc-ready">
              <Seat />
              <div>
                <h3>Before the first note</h3>
                <p>
                  Feet supported. Elbows near key height. Let your shoulders settle.
                  Finger 1 is your thumb.
                </p>
              </div>
            </div>
          )}
          {note && (
            <div className="tc-note">
              <small>
                {note.source === 'teacher' ? 'From your teacher' : 'Your reminder'}
              </small>
              <p>{note.text}</p>
            </div>
          )}
          {p.last && (
            <section className="tc-panel">
              <div className="tc-row tc-between">
                <h3>Last time</h3>
                <a className="text-link" href={'#/portfolio?take=tech-' + p.last.ts}>
                  Hear take <Icon name="arrow" size={15} />
                </a>
              </div>
              <p>
                {p.last.technique.ease === 'easy'
                  ? p.last.technique.message
                  : 'You stopped to rest. Start gently when you feel ready.'}
              </p>
              <small>
                {p.bestTempo
                  ? 'Fastest comfortable check · ' + p.bestTempo + ' bpm · '
                  : ''}
                {p.days} {p.days === 1 ? 'day' : 'days'} with a pass
              </small>
            </section>
          )}
          {p.retry && (
            <a className="tc-apply" href={movementUrl(forLesson(l).id)}>
              <Icon name="piano" size={20} />
              <span>
                <b>Movement coach</b>
                <small>{forLesson(l).title}</small>
              </span>
              <Icon name="arrow" />
            </a>
          )}
          <Setup lesson={l} />
          {!keyPractice && !returnTo && <Apply lesson={l} source={source} />}
          <Reflection key={l.id} lesson={l} settings={state} save={save} />
          <details className="tc-map">
            <summary>
              <Icon name="clock" />
              <b>How checks & daily practice work</b>
              <Icon name="next" />
            </summary>
            <p>
              Learn at your own pace, then hide the guides. For timed lessons, try the
              click and build up to the target at a comfortable speed.
            </p>
            <p>
              MIDI checks pitches, timing and selected releases. You and your teacher
              check fingering, posture and freedom of movement. A pass records one
              exercise. The advanced studies need continued work in real music with a
              teacher.
            </p>
            {(keyPractice || l.chapter >= 6) && (
              <p>
                After a pass, use + for an optional faster check. Keep the same tempo if
                the motion needs more work.
              </p>
            )}
            <div className="tc-row">
              <label>
                10-minute warm-up{' '}
                <select
                  value={
                    state.daily === undefined ? 'auto' : state.daily ? 'always' : 'off'
                  }
                  onChange={(e) =>
                    void save({
                      daily:
                        e.target.value === 'auto'
                          ? undefined
                          : e.target.value === 'always',
                    })
                  }
                >
                  <option value="auto">Rotate with Path</option>
                  <option value="always">Prefer technique</option>
                  <option value="off">Regular warm-up</option>
                </select>
              </label>
            </div>
            <p>
              Preferring technique replaces the musicality preference. Song assignments
              keep priority. A three-minute session stays short.
            </p>
          </details>
          <div className="tc-row tc-between tc-foot">
            <small>Take breaks. Stop if you feel pain.</small>
            <a className="text-link" href="#/daily" onClick={stop}>
              Daily coach <Icon name="arrow" size={16} />
            </a>
          </div>
        </>
      )}
    </section>
  );
}
