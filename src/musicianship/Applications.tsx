import { useRef, useState } from 'react';
import { sideBySide } from '../daily/music.ts';
import { compactScore } from '../keyboard/range.ts';
import { recordUrl } from '../performance/plan.ts';
import type { Performance, Selection } from '../portfolio/capture.ts';
import { isSong, piece, songIds } from '../song/catalog.ts';
import { courses, isCourse } from '../song/course/plan.ts';
import { barUrl } from '../song/skills/progress.ts';
import { useProgressStore } from '../store/index.ts';
import { chapters } from './course.ts';
import { professionalUrl } from './professional.ts';
import {
  applicationHistory,
  applicationPlan,
  matchesAttempt,
  saveDecision,
  sources,
  type Decision,
} from './applications.ts';
import { usePlayer } from './usePlayer.ts';
import { useSave } from './useSave.ts';

type Plan = ReturnType<typeof applicationPlan>;
type Submit = (row: Decision, take?: Performance) => void;
type Props = { plan: Plan; send: Submit };
const takeUrl = (id: string) => '#/portfolio?take=' + encodeURIComponent(id);

function Choose({ plan, send }: Props) {
  const { settings } = useProgressStore();
  const defaultEnd = plan.task.singleBar ? '1' : '4';
  const [id, select] = useState<string>(settings.songGoal ?? 'fur-elise');
  const [offline, ownScore] = useState(false);
  const [start, move] = useState('1');
  const [end, finish] = useState<string>(defaultEnd);
  const [name, title] = useState('');
  const [place, locate] = useState('');
  const [aim, decide] = useState('');
  const max = isSong(id) && isCourse(id) ? courses[id].bars : 8;
  const selection: Selection | undefined =
    !offline && isSong(id)
      ? {
          song: id,
          full: isCourse(id),
          part: 'together',
          compact: compactScore(settings),
          from: Number(start),
          to: Number(end),
        }
      : undefined;
  const work = selection ? piece(selection.song).title : name.trim();
  const passage = selection
    ? (start === end ? 'Bar ' + start : 'Bars ' + start + '–' + end) +
      ' · ' +
      (!selection.full ? '8-bar version' : selection.compact ? '61 keys' : 'As written')
    : place.trim();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send({ kind: 'choose', work, passage, selection, note: aim.trim() });
      }}
    >
      <p className="ms-direction">{plan.task.brief}</p>
      <div className="ms-actions">
        <button type="button" aria-pressed={!offline} onClick={() => ownScore(false)}>
          Library
        </button>
        <button type="button" aria-pressed={offline} onClick={() => ownScore(true)}>
          My own score
        </button>
      </div>
      {selection ? (
        <>
          <label>
            Piece
            <select
              value={id}
              onChange={(e) => {
                select(e.target.value);
                move('1');
                finish(defaultEnd);
              }}
            >
              {songIds.map((k) => (
                <option key={k} value={k}>
                  {piece(k).title}
                  {piece(k).composer && ' · ' + piece(k).composer}
                </option>
              ))}
            </select>
          </label>
          <div className="ms-actions">
            <label>
              {plan.task.singleBar ? 'Bar' : 'From bar'}
              <input
                type="number"
                min={1}
                max={max}
                required
                value={start}
                onChange={(e) => {
                  move(e.target.value);
                  if (plan.task.singleBar || Number(e.target.value) > Number(end))
                    finish(e.target.value);
                }}
              />
            </label>
            {!plan.task.singleBar && (
              <label>
                To bar
                <input
                  type="number"
                  min={Number(start) || 1}
                  max={max}
                  required
                  value={end}
                  onChange={(e) => finish(e.target.value)}
                />
              </label>
            )}
            <small>{max} bars available</small>
          </div>
        </>
      ) : (
        <>
          <label>
            Title and composer
            <input
              required
              maxLength={120}
              value={name}
              onChange={(e) => title(e.target.value)}
            />
          </label>
          <label>
            Bars or rehearsal mark
            <input
              required
              maxLength={80}
              value={place}
              onChange={(e) => locate(e.target.value)}
            />
          </label>
        </>
      )}
      <label>
        {plan.task.aim}
        <input
          required
          maxLength={300}
          value={aim}
          onChange={(e) => decide(e.target.value)}
        />
      </label>
      <button className="primary" disabled={!work || !passage || !aim.trim()}>
        Save my plan →
      </button>
      <small>
        Record one version today. Return another day for a new request and a listening
        check. Each step saves here.
      </small>
    </form>
  );
}

function Review({ plan, send }: Props) {
  const [by, credit] = useState<keyof typeof sources | ''>('');
  const [note, hear] = useState('');
  const [revision, change] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (by)
          send({ kind: 'review', by, note: note.trim(), revision: revision.trim() });
      }}
    >
      <p>
        Play both recordings without explaining the change first. Use your own recordings
        for any offline versions.
      </p>
      <label>
        Whose observation are you saving?
        <select
          required
          value={by}
          onChange={(e) => {
            credit(e.target.value as typeof by);
            hear('');
            change('');
          }}
        >
          <option value="">Choose a reviewer</option>
          {!plan.done && <option value="self">My own playback</option>}
          <option value="listener">A listener</option>
          <option value="teacher">My teacher</option>
        </select>
      </label>
      {by && (
        <>
          <p>{by === 'self' ? plan.task.test : 'Ask them “' + plan.task.ask + '”'}</p>
          <label>
            {by === 'self'
              ? 'Where did the effect change between versions?'
              : 'What exactly did they hear, and where?'}
            <input
              required
              maxLength={300}
              value={note}
              onChange={(e) => hear(e.target.value)}
            />
          </label>
          <label>
            Which bar will you change and how?
            <input
              required
              maxLength={240}
              value={revision}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <details>
            <summary>Try a smaller change</summary>
            <p>{plan.task.repair}</p>
          </details>
          <button
            className="primary"
            disabled={!note.trim() || !revision.trim() || note.trim() === revision.trim()}
          >
            Save feedback & plan →
          </button>
          <small>
            {by === 'self'
              ? 'You can add feedback from someone else later.'
              : 'Save only feedback you received. The app cannot verify who gave it.'}
          </small>
        </>
      )}
    </form>
  );
}

function Attempt({
  plan,
  send,
  available,
  recording,
}: Props & { available: Performance[]; recording: string | null }) {
  const { step, choice, last, task } = plan;
  const [id, attach] = useState(available.find((t) => t.id === recording)?.id ?? '');
  const [note, hear] = useState('');
  const [retry, again] = useState(false);
  const [change, revise] = useState('');
  const [confirmed, confirm] = useState(false);
  const take = available.find((t) => t.id === id);
  const s = choice?.selection;
  if (step !== 'first' && step !== 'second' && step !== 'revise') return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmed)
          send(
            {
              kind: step,
              note: note.trim(),
              retry: retry ? change.trim() : undefined,
              recording: take?.id,
            },
            take
          );
      }}
    >
      {step === 'revise' ? (
        <>
          <p>Try the change on its own. Then record the new version from the start.</p>
          <p className="ms-coach">{plan.cue}</p>
          <small>{task.test}</small>
        </>
      ) : (
        <>
          <p>{plan.cue}</p>
          <p className="ms-coach">Your plan · {last?.note}</p>
        </>
      )}
      {s && (
        <>
          <div className="ms-actions">
            <a
              href={recordUrl(s, 'private') + '&application=' + (plan.index + 1)}
              className="action primary"
            >
              Open recorder →
            </a>
            <a href={barUrl({ ...s, bar: s.from })}>Open bar {s.from} →</a>
          </div>
          <small>
            Use a MIDI keyboard to record here. For acoustic piano or a different score,
            record offline and listen back.
          </small>
          {available.length > 0 ? (
            <label>
              Link a saved MIDI take
              <select
                value={id}
                onChange={(e) => {
                  attach(e.target.value);
                  confirm(false);
                }}
              >
                <option value="">I used my own recorder</option>
                {available.map((p) => (
                  <option key={p.id} value={p.id}>
                    {new Date(p.ts).toLocaleString()} · {p.take.notes.length} notes
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <small>
              No new MIDI take for these bars yet. Screen sketches stay in your portfolio.
            </small>
          )}
        </>
      )}
      {take && <Playback key={take.id} takes={[take]} />}
      <label className="ms-check">
        <input
          type="checkbox"
          required
          checked={confirmed}
          onChange={(e) => confirm(e.target.checked)}
        />
        {take
          ? 'I played this version and listened back.'
          : 'I recorded this version offline and listened back.'}
      </label>
      <label>
        {step === 'first'
          ? 'What stood out on the first playback?'
          : step === 'second'
            ? 'What changed when you met the new request?'
            : 'What sounded different after the revision?'}
        <input
          required
          maxLength={300}
          value={note}
          onChange={(e) => hear(e.target.value)}
        />
      </label>
      {step === 'revise' && (
        <>
          <label className="ms-check">
            <input
              type="checkbox"
              checked={retry}
              onChange={(e) => again(e.target.checked)}
            />{' '}
            I want another pass
          </label>
          {retry && (
            <label>
              One adjustment for the next recording
              <input
                required
                maxLength={240}
                value={change}
                onChange={(e) => revise(e.target.value)}
              />
            </label>
          )}
        </>
      )}
      <button
        className="primary"
        disabled={!confirmed || !note.trim() || (retry && !change.trim())}
      >
        {step === 'first'
          ? 'Save first version'
          : step === 'second'
            ? 'Save & compare →'
            : retry
              ? 'Save & try again →'
              : 'Save revision'}
      </button>
    </form>
  );
}

function Playback({ takes }: { takes: Performance[] }) {
  const { run, busy, issue, hear, halt } = usePlayer();
  const a = takes[0]!;
  const b = takes[1];
  return (
    <div className="ms-actions">
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          run
            ? halt()
            : void hear('Review', b ? sideBySide(a.take, b.take) : a.take.notes)
        }
      >
        {run ? 'Stop playback' : b ? 'Hear first → second' : 'Hear take'}
      </button>
      {takes.map((t, i) => (
        <a key={t.id} href={takeUrl(t.id)}>
          {b ? (i === 0 ? 'First' : 'Second') : 'Portfolio'} →
        </a>
      ))}
      {issue && <small role="alert">{issue}</small>}
    </div>
  );
}

function Adapt({ plan, send }: Props) {
  const [note, set] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send({ kind: 'adapt', note: note.trim() });
      }}
    >
      <p className="ms-direction">{plan.task.change}</p>
      <small>Your first plan · {plan.choice?.note}</small>
      <label>
        {plan.task.decide}
        <input
          required
          maxLength={300}
          value={note}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button className="primary" disabled={!note.trim()}>
        Save my new plan →
      </button>
    </form>
  );
}

export default function Applications({
  index,
  now,
  daily,
  rest,
  recording,
}: {
  index: number;
  now: number;
  daily: boolean;
  rest: boolean;
  recording: string | null;
}) {
  const { settings, sessions } = useProgressStore();
  const { pending, error, save } = useSave();
  const [saved, stamp] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const state = settings.musicianship?.applications;
  const time = Math.max(saved, now);
  const plan = applicationPlan(state, index, time);
  const { choice, step, waiting, done, current, entries, needsListener } = plan;
  const performances = sessions.flatMap((r) => [
    ...(r.song?.recordings ?? []),
    ...(r.studies ?? []).flatMap((s) => (s.performance ? [s.performance] : [])),
  ]);
  const available = performances
    .filter((t) => matchesAttempt(plan, t, time))
    .sort((a, b) => b.ts - a.ts);
  const pair = current.flatMap((r) => {
    if (r.kind !== 'first' && r.kind !== 'second') return [];
    const take = performances.find((t) => t.id === r.recording);
    return take ? [take] : [];
  });
  const send: Submit = (row, take) => {
    let ts = 0;
    void save(
      (s, when) => {
        ts = when;
        const applications = saveDecision(s?.applications, index, when, row, take);
        if (!applications || applications === s?.applications)
          throw new Error('Invalid project step');
        return { ...s, applications };
      },
      () => {
        stamp(ts);
        heading.current?.focus();
      }
    );
  };
  const content = { plan, send };
  const journal = applicationHistory({ [index]: entries });
  const stopped = rest && !done && !waiting && step !== 'review';
  const finish = daily ? '#/daily' : professionalUrl;
  const phase = {
    choose: 0,
    first: 0,
    adapt: 1,
    second: 1,
    review: 2,
    revise: 3,
    done: 4,
  }[step];
  return (
    <>
      <ol className="ms-rail" aria-label="Project progress">
        {['First take', 'Adapt', 'Compare', 'Revise'].map((name, i) => (
          <li
            key={name}
            data-past={i < phase}
            aria-current={i === phase ? 'step' : undefined}
          >
            {name}
          </li>
        ))}
      </ol>
      <div className="ms-panel" key={index}>
        <div className="ms-kicker">
          Repertoire · {index + 1} · {chapters[index]!.name}
        </div>
        <h1 ref={heading} tabIndex={-1} className="ms-pro-title">
          {plan.title}
        </h1>
        {choice && (
          <small>
            {choice.work} · {choice.passage}
          </small>
        )}
        <h2 aria-live="polite">
          {stopped
            ? 'Rest your hands today'
            : waiting
              ? 'First version saved'
              : plan.heading}
        </h2>
        {pair.length > 0 && (stopped || waiting || step === 'review' || done) && (
          <Playback takes={pair} />
        )}
        {stopped ? (
          <p>Keep your place. You can listen to saved takes below.</p>
        ) : waiting ? (
          <p>
            Come back on{' '}
            {new Date(plan.due!).toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}{' '}
            or later for the next request.
          </p>
        ) : (
          <fieldset key={entries.length} disabled={pending}>
            {step === 'choose' ? (
              <Choose {...content} />
            ) : step === 'adapt' ? (
              <Adapt {...content} />
            ) : step === 'review' ? (
              <Review {...content} />
            ) : done ? (
              <>
                <p>{plan.last?.note}</p>
                <small>
                  {plan.cue} This is your practice record. It doesn’t change your assessed
                  skills.
                </small>
                {needsListener && (
                  <details>
                    <summary>Add a listener or teacher review</summary>
                    <Review {...content} />
                  </details>
                )}
              </>
            ) : (
              <Attempt {...content} available={available} recording={recording} />
            )}
          </fieldset>
        )}
        {error && <p role="alert">{error}</p>}
        {(stopped || waiting || done || daily) && (
          <div className="ms-actions">
            <a
              className={stopped || waiting || done ? 'action primary' : 'text-link'}
              href={finish}
            >
              {daily ? 'Return to daily practice' : 'Back to professional musicianship'} →
            </a>
          </div>
        )}
      </div>
      {journal.length > 0 && (
        <details className="ms-section">
          <summary>Decisions & recordings · {journal.length}</summary>
          {journal.toReversed().map((r) => (
            <article className="ms-listening" key={r.ts}>
              <small>
                {new Date(r.ts).toLocaleDateString()} · {r.detail}
              </small>
              <p>{r.note}</p>
              {r.cue && <strong>Next change · {r.cue}</strong>}
              {r.recording &&
                (performances.some((t) => t.id === r.recording) ? (
                  <a href={takeUrl(r.recording)}>Open recording →</a>
                ) : (
                  <small>Recording unavailable on this device.</small>
                ))}
            </article>
          ))}
        </details>
      )}
      {choice && !rest && (
        <details key={index + '/' + entries.length} className="ms-section">
          <summary>Start with another passage</summary>
          <p>
            Your notes and recordings stay in the journal. Saving starts a new project
            here.
          </p>
          <fieldset disabled={pending}>
            <Choose {...content} />
          </fieldset>
        </details>
      )}
    </>
  );
}
