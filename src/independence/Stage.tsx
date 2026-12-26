import { useState, type ReactNode } from 'react';
import { linkTo } from '../concert/rubric.ts';
import { projectUrl } from '../live/path.ts';
import type { SongId } from '../song/catalog.ts';
import { store, useProgressStore } from '../store/index.ts';
import { afterDays } from '../mastery/proof.ts';
import {
  decisions,
  livePlan,
  localDate,
  results,
  stageError,
  stagePlan,
  voices,
  type StageEntry,
  type StageEvent,
} from './stage.ts';
import './stage.css';

type Props = {
  entries: StageEntry[];
  send: (event: StageEvent) => void;
  guided: boolean;
  pending: boolean;
  title: string;
  now: number;
  song?: SongId;
};
type Plan = ReturnType<typeof stagePlan>;
type FormProps = { q: Plan; send: Props['send']; guided: boolean; now: number };
function Save({
  q,
  event,
  send,
  now,
  children,
  label,
}: { event: StageEvent; children: ReactNode; label: string } & FormProps) {
  const problem = stageError(q, event, now);
  return (
    <form
      className="ia-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!problem) send(event);
      }}
    >
      {children}
      <button className="primary" disabled={!!problem}>
        {label}
      </button>
    </form>
  );
}

function Programme(props: FormProps) {
  const { q, now, guided } = props;
  const [order, setOrder] = useState(q.programme?.order.join('\n') ?? q.work);
  const [room, change] = useState(q.programme?.room ?? '');
  const [slot, time] = useState(String(q.programme?.minutes ?? ''));
  const [date, schedule] = useState(q.date ?? '');
  const event: StageEvent = {
    type: 'programme',
    order: order
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    room: room.trim(),
    minutes: Number(slot),
    date: date || undefined,
  };
  const problem = stageError(q, event, now);
  return (
    <Save
      {...props}
      event={event}
      label={q.programme ? 'Start revised programme' : 'Save programme →'}
    >
      <div className="ia-stack ia-reading">
        <strong>{q.work}</strong>
        <details>
          <summary>
            {event.order.length > 1
              ? event.order.length + ' works · Edit order'
              : 'Add other works'}
          </summary>
          <label>
            Programme in order · One work per line
            <textarea
              value={order}
              onChange={(e) => setOrder(e.target.value)}
              rows={4}
              maxLength={2400}
            />
          </label>
          {problem && (problem.startsWith('Keep') || problem.startsWith('Give')) && (
            <small role="alert">{problem}</small>
          )}
        </details>
      </div>
      <label>
        Where will you play? What will you need to allow for?
        <input
          required
          maxLength={360}
          value={room}
          onChange={(e) => change(e.target.value)}
          placeholder={guided ? 'Small hall · I need a quiet page turn' : undefined}
        />
      </label>
      <div className="ci-stage-row">
        <label>
          Time available · min
          <input
            type="number"
            min="0.01"
            step="any"
            required
            value={slot}
            onChange={(e) => time(e.target.value)}
          />
        </label>
        <label>
          Performance date · Optional
          <input
            type="date"
            min={localDate(now)}
            value={date}
            onChange={(e) => schedule(e.target.value)}
          />
        </label>
      </div>
      {date && date < localDate(now) && (
        <small role="alert">Pick a new date or clear the old one.</small>
      )}
      {date && date >= localDate(now) && date < localDate(afterDays(now, 3)) ? (
        <small role="status">
          Two dress days and a later performance won’t fit before this date. Keep your
          real date and use a later mock if needed.
        </small>
      ) : (
        <small>
          Allow two separate dress days and a later performance. A private mock concert
          works too.
        </small>
      )}
    </Save>
  );
}

function Anchors(props: FormProps) {
  const [entry, first] = useState('');
  const [rejoin, second] = useState('');
  const [intention, aim] = useState('');
  const event: StageEvent = {
    type: 'anchors',
    entry: entry.trim(),
    rejoin: rejoin.trim(),
    intention: intention.trim(),
  };
  return (
    <Save {...props} event={event} label="Save my cues">
      <label>
        Where can you start cold inside the piece?
        <input
          value={entry}
          required
          maxLength={360}
          onChange={(e) => first(e.target.value)}
          placeholder={
            props.guided ? 'The change to minor · hear the bass first' : undefined
          }
        />
      </label>
      <label>
        Where else could you rejoin after a slip?
        <input
          value={rejoin}
          required
          maxLength={360}
          onChange={(e) => second(e.target.value)}
          placeholder={
            props.guided ? 'Return of the theme · pick up the upbeat' : undefined
          }
        />
      </label>
      {entry.trim() &&
        rejoin.trim() &&
        stageError(props.q, event, props.now) &&
        intention.trim() && <small>Choose two distinct places.</small>}
      <label>
        What should your listener hear?
        <input
          value={intention}
          required
          maxLength={360}
          onChange={(e) => aim(e.target.value)}
        />
      </label>
      <small>Use your own cues and score. Give the first dress run on a later day.</small>
    </Save>
  );
}

function Run(props: FormProps) {
  const { q } = props;
  const [result, choose] = useState<keyof typeof results>();
  const [minutes, record] = useState('');
  const [heard, note] = useState('');
  const [by, source] = useState<keyof typeof voices>('self');
  const [feedback, listen] = useState('');
  const [lesson, remember] = useState('');
  const final = q.step === 'debrief';
  const shared = {
    result: result!,
    minutes: Number(minutes),
    heard: heard.trim(),
    by,
    feedback: by === 'self' ? undefined : feedback.trim(),
  };
  const event: StageEvent = final
    ? { ...shared, type: 'debrief', audience: q.needsListener, lesson: lesson.trim() }
    : { ...shared, type: 'dress' };
  return (
    <div className="ia-stack">
      <p>{q.cue}</p>
      {final ? (
        <small>
          Time the whole programme, from your entrance through the last silence.
        </small>
      ) : (
        <div className="ia-reading">
          {props.guided && (
            <>
              <strong>Cold entry · {q.anchors!.entry}</strong>
              <strong>Rejoin · {q.anchors!.rejoin}</strong>
            </>
          )}
          <small>
            Enter from your first cue without a run-up. Leave a note out and rejoin at
            your second cue. Then time a separate first take of the entire programme.
            Include transitions.
          </small>
        </div>
      )}
      <small>
        {q.programme!.minutes} min available · {q.programme!.room}
      </small>
      <details className="ia-drawer">
        <summary>
          {final
            ? q.needsListener
              ? 'I performed for an audience'
              : 'I gave my private mock concert'
            : 'I’ve tried the dress run'}
        </summary>
        <Save
          {...props}
          event={event}
          label={final ? 'Save performance review' : 'Save dress run'}
        >
          <label>
            {final
              ? 'What happened on stage?'
              : 'How did the entry, recovery and first take go?'}
            <select
              value={result ?? ''}
              required
              onChange={(e) => choose(e.target.value as keyof typeof results)}
            >
              <option value="" disabled>
                Choose the outcome
              </option>
              {Object.entries(results).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </select>
            {!final && (
              <small>
                Choose either of the first two only if both cues worked and the entire set
                held without coaching.
              </small>
            )}
          </label>
          <label>
            Elapsed minutes · Include changes between works
            <input
              type="number"
              min="0.01"
              step="any"
              required
              value={minutes}
              onChange={(e) => record(e.target.value)}
            />
          </label>
          {Number(minutes) > q.programme!.minutes && (
            <small role="status">
              Over the allotted time. Save what happened, then review the timing.
            </small>
          )}
          <label>
            Which moment showed whether your intention came through?
            <textarea
              required
              maxLength={360}
              value={heard}
              onChange={(e) => note(e.target.value)}
              rows={2}
            />
          </label>
          <label>
            Whose feedback do you have?
            <select
              value={by}
              onChange={(e) => source(e.target.value as keyof typeof voices)}
            >
              {Object.entries(voices).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {by !== 'self' && (
            <label>
              What did they actually hear?
              <input
                required
                maxLength={360}
                value={feedback}
                onChange={(e) => listen(e.target.value)}
              />
            </label>
          )}
          {final && (
            <label>
              What was different from your dress runs?
              <textarea
                required
                maxLength={360}
                value={lesson}
                onChange={(e) => remember(e.target.value)}
                rows={2}
              />
            </label>
          )}
          <small>
            Your account of this performance stays separate from concert-readiness checks.
          </small>
        </Save>
      </details>
    </div>
  );
}

function Repair(props: FormProps) {
  const { q, guided } = props;
  const [note, save] = useState('');
  return (
    <Save
      {...props}
      event={{ type: 'repair', note: note.trim() }}
      label="Save and let it settle"
    >
      <blockquote>
        {q.last?.type === 'decision' ? q.last.why : q.recent!.heard}
      </blockquote>
      {q.recent?.feedback && (
        <p>
          {voices[q.recent.by]} · {q.recent.feedback}
        </p>
      )}
      {q.recent!.minutes > q.programme!.minutes && (
        <p>
          {q.recent!.minutes} min played · {q.programme!.minutes} min available
        </p>
      )}
      {guided && q.concern && <p>{q.concern}</p>}
      <label>
        Test one change away from the app. What improved when you put it back in context?
        <textarea
          required
          maxLength={360}
          rows={2}
          value={note}
          onChange={(e) => save(e.target.value)}
        />
      </label>
      <small>
        Keep your previous notes. A fresh pair of dress runs starts on a later day.
      </small>
    </Save>
  );
}

function Decision(props: FormProps) {
  const { q } = props;
  const [choice, set] = useState<keyof typeof decisions>();
  const [why, write] = useState('');
  return (
    <Save
      {...props}
      event={{ type: 'decision', choice: choice!, why: why.trim() }}
      label="Save my decision"
    >
      <p>{q.anchors!.intention}</p>
      {q.clear.slice(-2).map((run) => (
        <div className="ia-reading" key={run.ts}>
          <small>
            {new Date(run.ts).toLocaleDateString()} · {run.minutes} of{' '}
            {q.programme!.minutes} min · {results[run.result]}
          </small>
          <p>{run.heard}</p>
          {run.by !== 'self' && (
            <p>
              {voices[run.by]} · {run.feedback}
            </p>
          )}
        </div>
      ))}
      <label>
        What would you choose based on these two runs?
        <select
          required
          value={choice ?? ''}
          onChange={(e) => set(e.target.value as keyof typeof decisions)}
        >
          <option value="" disabled>
            Choose your next step
          </option>
          {Object.entries(decisions).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label>
        {choice === 'defer'
          ? 'What needs another test?'
          : 'What evidence supports your choice?'}
        <textarea
          required
          maxLength={360}
          rows={2}
          value={why}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <small>
        A private mock records rehearsal experience. Only report an audience if people
        were there.
      </small>
    </Save>
  );
}

function ProgrammeDetails(props: FormProps) {
  const { q, now } = props;
  const [date, change] = useState(q.date ?? '');
  return (
    <details className="ia-drawer">
      <summary>
        My programme · {q.programme!.minutes} min{q.date && ' · ' + q.date}
      </summary>
      <ol>
        {q.programme!.order.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
      <p>{q.programme!.room}</p>
      {q.anchors && <p>{q.anchors.intention}</p>}
      {!q.done && (
        <>
          <Save {...props} event={{ type: 'reschedule', date }} label="Update date">
            <label>
              Performance date · Clear to leave open
              <input
                type="date"
                min={localDate(now)}
                value={date}
                onChange={(e) => change(e.target.value)}
              />
            </label>
          </Save>
          <details>
            <summary>Revise the set or change the slot</summary>
            <p>This starts fresh dress runs. Earlier reports stay in your journal.</p>
            <Programme {...props} />
          </details>
        </>
      )}
    </details>
  );
}

export function External({ q, song }: { q: Plan; song?: SongId }) {
  const { settings } = useProgressStore();
  const [busy, set] = useState(false);
  const [error, warn] = useState(false);
  const saved = settings.live?.projects ?? [];
  const project = livePlan(q, saved, song);
  if (!project) return null;
  const known = !!project.song || saved.some((p) => p.key === project.key);
  async function link() {
    set(true);
    warn(false);
    try {
      const live = store.settings.live;
      const projects = live?.projects ?? [];
      const current = livePlan(q, projects, song);
      if (!current || projects.some((p) => p.key === current.key))
        throw new Error('Already saved');
      await store.writeSettings({ live: { ...live, projects: [...projects, current] } });
    } catch {
      warn(true);
    } finally {
      set(false);
    }
  }
  return (
    <details className="ia-drawer">
      <summary>Want a separate concert-readiness check?</summary>
      <p>
        Use the same music for witnessed performances and specialist reviews. Your own
        rehearsal reports stay here.
      </p>
      <div className="ia-buttons">
        {known ? (
          <>
            <a href={projectUrl(project.key)}>Live performance →</a>
            <a href={linkTo(project.key)}>Concert readiness →</a>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => void link()}>
            Add programme to Live performance
          </button>
        )}
      </div>
      {error && <small role="alert">Couldn’t link this programme. Try again.</small>}
    </details>
  );
}

export default function Stage({
  entries,
  title,
  now,
  send,
  pending,
  guided,
  song,
}: Props) {
  const q = stagePlan(entries, title, now);
  const props = { q, now, send, guided };
  return (
    <fieldset className="ia-stack ci-stage" key={entries.length} disabled={pending}>
      {q.waiting ? (
        <>
          <p>{q.cue}</p>
          {q.step === 'dress' && (
            <small>
              Leave the entries untouched until then. You can take your programme and
              personal cues away with you.
            </small>
          )}
          {q.step === 'debrief' && (
            <p>{q.needsListener ? 'Audience performance' : 'Private mock concert'}</p>
          )}
        </>
      ) : q.step === 'programme' ? (
        <Programme {...props} />
      ) : q.step === 'anchors' ? (
        <Anchors {...props} />
      ) : q.step === 'dress' || q.step === 'debrief' ? (
        <Run {...props} />
      ) : q.step === 'repair' ? (
        <Repair {...props} />
      ) : q.step === 'decision' ? (
        <Decision {...props} />
      ) : (
        <p>{q.report}</p>
      )}
      {q.step === 'debrief' && (
        <details className="ia-drawer">
          <summary>Change my decision</summary>
          <Decision {...props} />
        </details>
      )}
      {q.programme && <ProgrammeDetails {...props} />}
      {q.anchors && <External q={q} song={song} />}
    </fieldset>
  );
}
