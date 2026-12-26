import { useState } from 'react';
import { diagnosisPlan } from './diagnosis.ts';
import { stagePlan } from './stage.ts';
import {
  progress,
  valid,
  validMap,
  type Project,
  type Reading,
  type Send,
  type MapEntry,
  type Return,
} from './plan.ts';

type Props = { p: Project; send: Send; guided: boolean };
export function MapScore({ p, send, guided }: Props) {
  const [ready, begin] = useState(guided);
  const [intent, setIntent] = useState('');
  const [method, setMethod] = useState('');
  const [sections, set] = useState<MapEntry[]>([
    { name: '', cue: '' },
    { name: '', cue: '' },
  ]);
  const reading: Reading = {
    intent: intent.trim(),
    method: method.trim(),
    sections: sections.map((r) => ({ name: r.name.trim(), cue: r.cue.trim() })),
  };
  function change(i: number, patch: Partial<MapEntry>) {
    set(sections.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  }
  if (!ready && !guided)
    return (
      <div className="ia-stack">
        <p>
          Take your score and close the app. Study it without a model, decide how it
          should sound and design your own rehearsal.
        </p>
        <small>
          Come back when you have a plan. It’s fine to do the playing and problem-solving
          offline too.
        </small>
        <button className="primary" onClick={() => begin(true)}>
          Log my plan →
        </button>
      </div>
    );
  return (
    <form
      className="ia-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (validMap(reading)) send({ type: 'map', reading });
      }}
    >
      {guided && (
        <p>
          Scan the opening, a turning point and the ending. Circle a detail that changes
          how you want the piece to sound.
        </p>
      )}
      <label>
        What should a listener hear?
        <input
          required
          maxLength={260}
          value={intent}
          onChange={(e) => setIntent(e.target.value)}
          placeholder={
            guided ? 'A quiet opening that grows into a single peak' : undefined
          }
        />
      </label>
      <label>
        How will you learn it?
        <input
          required
          maxLength={320}
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          placeholder={
            guided
              ? 'Sing the melody, add the bass, then join in pairs of bars'
              : undefined
          }
        />
      </label>
      <div className="ia-stack">
        <strong>Map the whole piece</strong>
        <small>
          Give each section a different name and a sound or gesture you can start from.
          Use at least two.
        </small>
        {sections.map((row, i) => (
          <div className="ci-pair" key={i}>
            <label>
              Section {i + 1}
              <input
                required
                maxLength={120}
                value={row.name}
                onChange={(e) => change(i, { name: e.target.value })}
                placeholder={
                  guided
                    ? i === 0
                      ? 'Opening · bars 1–8'
                      : i === 1
                        ? 'Answer · bars 9–16'
                        : 'Section or bars'
                    : undefined
                }
              />
            </label>
            <label>
              Restart cue
              <input
                aria-label={'Restart cue for section ' + (i + 1)}
                required
                maxLength={180}
                value={row.cue}
                onChange={(e) => change(i, { cue: e.target.value })}
                placeholder={
                  guided
                    ? i === 0
                      ? 'Low octave, soft attack'
                      : 'Listen for the pickup'
                    : undefined
                }
              />
            </label>
            {sections.length > 2 && (
              <button
                type="button"
                aria-label={'Remove section ' + (i + 1)}
                onClick={() => set(sections.filter((_, n) => n !== i))}
              >
                ×
              </button>
            )}
          </div>
        ))}
        <div className="ia-buttons">
          <button
            type="button"
            className="ia-quiet"
            onClick={() => set([...sections, { name: '', cue: '' }])}
          >
            + Add section
          </button>
        </div>
      </div>
      <button className="primary" disabled={!validMap(reading)}>
        Save my plan →
      </button>
      <small>{p.source.title} · You can save this plan to use away from the app.</small>
    </form>
  );
}

export function Section({ p, send, guided }: Props) {
  const { sections, count, next } = progress(p);
  const [chosen, choose] = useState(next!.index);
  const [retry, repeat] = useState(false);
  const [note, write] = useState('');
  const part = sections[chosen]!;
  const following = sections[chosen + 1];
  return (
    <div className="ia-stack">
      <div className="ia-row">
        <label>
          Work on
          <select
            value={chosen}
            onChange={(e) => {
              choose(Number(e.target.value));
              repeat(false);
              write('');
            }}
          >
            {sections.map((s) => (
              <option key={s.index} disabled={s.ready} value={s.index}>
                {s.ready ? '✓ ' : ''}
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <small>
          {count} of {sections.length} joined
        </small>
      </div>
      <blockquote>{part.cue}</blockquote>
      <p>{part.last?.note || p.reading!.method}</p>
      <strong>
        {following
          ? 'Play into ' + following.name + '.'
          : 'Carry the last phrase through the final release.'}
      </strong>
      {guided && (
        <small>
          Work offline. Cover your cues and begin from inside the music. Then come from
          the preceding phrase without slowing at the join.
        </small>
      )}
      {retry ? (
        <form
          className="ia-stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid(note))
              send({ type: 'section', index: chosen, status: 'repeat', note });
          }}
        >
          <label>
            One thing to change next time
            <input
              required
              maxLength={280}
              value={note}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <div className="ia-buttons">
            <button className="primary" disabled={!valid(note)}>
              Save for another pass
            </button>
            <button type="button" onClick={() => repeat(false)}>
              Back
            </button>
          </div>
        </form>
      ) : (
        <div className="ia-buttons">
          <button
            className="primary"
            onClick={() =>
              send({ type: 'section', index: chosen, status: 'ready', note: '' })
            }
          >
            Started and joined unaided
          </button>
          <button onClick={() => repeat(true)}>Needs work</button>
        </div>
      )}
    </div>
  );
}

export function Whole({ p, send, guided }: Props) {
  const [note, write] = useState('');
  const [minutes, time] = useState('');
  return (
    <form
      className="ia-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid(note)) send({ type: 'piece', minutes: Number(minutes), note });
      }}
    >
      <blockquote>{p.reading!.intent}</blockquote>
      <p>
        Play the complete piece with the app closed. Use the score as needed. Finish even
        if a join goes wrong.
      </p>
      {guided && (
        <small>
          Record the run if you can. Listen once without stopping. Mark where your
          attention slipped or the sound changed.
        </small>
      )}
      <label>
        What came across in that run?
        <input
          required
          maxLength={320}
          value={note}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <label>
        Minutes played, rounded up
        <input
          type="number"
          min="1"
          max="240"
          required
          value={minutes}
          onChange={(e) => time(e.target.value)}
        />
      </label>
      <button className="primary" disabled={!valid(note) || !minutes}>
        Save whole run →
      </button>
    </form>
  );
}

export function Recall({
  p,
  send,
  due,
  now,
}: {
  p: Project;
  send: Send;
  due: number;
  now: number;
}) {
  const [heard, write] = useState('');
  const sections = p.reading!.sections;
  // Use an interior start that stays the same after refreshing this attempt.
  const inside = sections[1 + ((p.started + p.repairs.length) % (sections.length - 1))]!;
  if (now < due)
    return (
      <div className="ia-stack">
        <p>
          You found a change that worked in the phrase. Give it a night before you check
          it.
        </p>
        <strong>
          From{' '}
          {new Date(due).toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
          })}{' '}
          · Before practising
        </strong>
        <small>
          Bring your score. Leave your rehearsal notes closed. Your next check is saved
          here.
        </small>
      </div>
    );
  return (
    <form
      className="ia-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid(heard)) send({ type: 'recall', heard });
      }}
    >
      <p>
        Before warming up, start at <strong>{inside.name}</strong>. Then play the whole
        piece with the app closed. Your score is allowed.
      </p>
      <label>
        What happened at the restart and at the weak spot?
        <textarea
          required
          maxLength={360}
          rows={3}
          value={heard}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <small>Your earlier notes stay hidden until you save what you heard.</small>
      <button className="primary" disabled={!valid(heard)}>
        Save & compare →
      </button>
    </form>
  );
}
export function Compare({ p, send }: Props) {
  const last = p.repairs.at(-1)!;
  const d = diagnosisPlan(last.entries);
  const result = (result: Return['result']) => send({ type: 'compare', result });
  return (
    <div className="ia-stack">
      <div className="ci-comparison">
        <div>
          <small>Your test · {d.spot}</small>
          <p>{d.criterion}</p>
        </div>
        <div>
          <small>Today · Before looking back</small>
          <p>{last.recall!.heard}</p>
        </div>
      </div>
      <strong>Did both the cold start and your repair hold up?</strong>
      <div className="ia-buttons">
        <button className="primary" onClick={() => result('held')}>
          Both held unaided
        </button>
        <button onClick={() => result('lost')}>One slipped</button>
        <button onClick={() => result('help')}>I needed a prompt</button>
      </div>
      <small>If either needed work, test a different fix before the next cold run.</small>
    </div>
  );
}
export function Close({ p, send, now }: { p: Project; send: Send; now: number }) {
  const concert = stagePlan(p.stage, p.source.title, now);
  const [lesson, write] = useState('');
  const [own, decide] = useState<boolean>();
  return (
    <form
      className="ia-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid(lesson) && own !== undefined) send({ type: 'finish', own, lesson });
      }}
    >
      <p>
        {concert.performed
          ? 'Audience performance logged.'
          : 'Private mock concert logged.'}{' '}
        {p.solo && !p.helped
          ? 'Your project used the score-only path.'
          : 'You used some guidance for this project.'}
      </p>
      {concert.report && <blockquote>{concert.report}</blockquote>}
      <label>
        Keep one lesson for your next piece
        <textarea
          maxLength={360}
          rows={2}
          value={lesson}
          required
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <fieldset>
        <legend>Across the project, who chose the practice methods and fixes?</legend>
        <div className="ia-buttons">
          <button type="button" onClick={() => decide(true)} aria-pressed={own === true}>
            I chose them myself
          </button>
          <button
            type="button"
            onClick={() => decide(false)}
            aria-pressed={own === false}
          >
            I used help
          </button>
        </div>
      </fieldset>
      <small>
        Listener observations are welcome. Coaching or following a model counts as help.
        Your answer is a personal record.
      </small>
      <button className="primary" disabled={!valid(lesson) || own === undefined}>
        Save to my journal
      </button>
    </form>
  );
}
