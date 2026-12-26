import { useState, type ReactNode } from 'react';
import Icon from '../Icon.tsx';
import { stageUrl } from '../curriculum/syllabus.ts';
import { programmeUrl } from '../recital/programmes.ts';
import { artwork } from '../song/catalog.ts';
import { store } from '../store/index.ts';
import { daysBetween } from '../store/weeks.ts';
import { reschedule, type Checkpoint, type Progression } from './progression.ts';
import './checkpoint.css';

const date = new Intl.DateTimeFormat('en', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

export function Evidence({ check }: { check: Checkpoint }) {
  const { stage, profile, verified, paperCount, exam, programme } = check;
  const goals = [
    ['Lessons', stage.cleared, stage.total, stageUrl(stage.stage)],
    ['Skills', verified, profile.length, '#/roadmap?skills&stage=' + stage.stage.id],
    ['Exam papers', paperCount, exam.status.length, '#/exam?stage=' + stage.stage.id],
    [
      'Performances',
      programme.count,
      programme.pieces.length,
      programmeUrl(stage.number),
    ],
  ] as const;
  return (
    <nav
      className="checkpoint-goals"
      aria-label={'Stage ' + (stage.number + 1) + ' evidence'}
    >
      {goals.map(([name, count, total, link]) => (
        <a key={name} href={link} data-met={count === total}>
          <span>
            {name === 'Skills'
              ? check.met + (check.met === 1 ? ' skill learned' : ' skills learned')
              : name}
          </span>
          <strong>
            {name === 'Skills' ? (
              <>
                {count === total && <Icon name="check" size={16} />} {count} of {total}{' '}
                applied
              </>
            ) : count === total ? (
              <>
                <Icon name="check" size={16} /> Done
              </>
            ) : (
              count + ' / ' + total
            )}
          </strong>
        </a>
      ))}
    </nav>
  );
}

export default function CheckpointCard({
  check,
  now,
  alternative,
  onStart,
  onward,
}: {
  check: Checkpoint;
  now: number;
  alternative?: ReactNode;
  onStart?: () => void;
  onward?: { href: string; label: string };
}) {
  const { stage, task, waiting, complete } = check;
  const { id, art, pieces, level } = stage.stage;
  const [error, fail] = useState(false);
  const [busy, save] = useState(false);
  async function schedule(key: string, days: number) {
    save(true);
    fail(false);
    try {
      await store.writeSettings({ path: reschedule(store.settings, now, key, days) });
    } catch {
      fail(true);
    } finally {
      save(false);
    }
  }
  const need = task?.needs;
  const reviewer = need === 'teacher' || need === 'listener';
  return (
    <section className="checkpoint" style={artwork(art ?? pieces[0] ?? 'after-hours')}>
      <div className="checkpoint-body">
        <div className="date-line">
          Stage {stage.number + 1} · {level} ·{' '}
          {complete ? 'Mastery demonstrated' : 'Lessons complete'}
        </div>
        <div aria-live="polite">
          <h2>
            {task?.title ??
              (complete ? 'You’ve demonstrated every goal' : 'Your next check can wait')}
          </h2>
          {task ? (
            <>
              <strong>
                {task.label}
                {need === 'midi' && ' · MIDI'}
              </strong>
              <p>{task.cue}</p>
            </>
          ) : (
            <p>
              {complete
                ? check.refresh
                  ? 'Your stage result is saved. Open your skills to refresh older evidence.'
                  : 'You retained all six skills, applied them to new music and completed the exams and performances.'
                : 'Your progress is saved. Come back when the next check opens.'}
            </p>
          )}
        </div>
        <div className="checkpoint-actions">
          {task ? (
            <a
              className="action primary"
              href={task.href + '&checkpoint=' + id}
              onClick={
                onStart
                  ? (e) => {
                      e.preventDefault();
                      onStart();
                    }
                  : undefined
              }
            >
              {task.kind === 'performance'
                ? 'Open performance'
                : task.kind === 'exam'
                  ? 'Open paper'
                  : task.kind === 'rehearsal'
                    ? 'Rehearse solo'
                    : task.kind === 'proof'
                      ? 'Open check'
                      : 'Practise this'}{' '}
              <Icon name="arrow" size={16} />
            </a>
          ) : (
            onward && (
              <a className="action primary" href={onward.href}>
                {onward.label} <Icon name="arrow" size={16} />
              </a>
            )
          )}
          {alternative}
        </div>
        {task && (
          <details key={task.id}>
            <summary>
              {reviewer ? 'No ' + need + ' available?' : 'Choose another task'}
            </summary>
            <div className="checkpoint-actions">
              {(need === 'midi' || task.kind === 'proof') && (
                <button disabled={busy} onClick={() => void schedule('midi', 1)}>
                  No MIDI today
                </button>
              )}
              <button
                disabled={busy}
                onClick={() => void schedule(reviewer ? need : task.id, 1)}
              >
                Try tomorrow
              </button>
              <button
                disabled={busy}
                onClick={() => void schedule(reviewer ? need : task.id, 7)}
              >
                Try in a week
              </button>
            </div>
            <p>
              {reviewer
                ? 'Arrange a time with your ' + need + '. Practise will remind you here.'
                : 'Practise will bring this back automatically. You can still open it anytime.'}
            </p>
          </details>
        )}
        {waiting.length > 0 && (
          <details>
            <summary>
              Coming up · {waiting[0]!.title}{' '}
              {daysBetween(now, waiting[0]!.until) === 1
                ? 'tomorrow'
                : date.format(waiting[0]!.until)}
            </summary>
            {waiting.map(({ key, title, until }, i) => (
              <div key={i} className="checkpoint-actions">
                <span>
                  {title} · {date.format(until)}
                </span>
                {key && (
                  <button disabled={busy} onClick={() => void schedule(key, 0)}>
                    Bring back
                  </button>
                )}
              </div>
            ))}
          </details>
        )}
        {error && <p role="alert">Couldn’t save this change. Try again.</p>}
      </div>
      <Evidence check={check} />
    </section>
  );
}

export function StageFinish({
  route,
  check,
  now,
}: {
  route: Progression;
  check: Checkpoint;
  now: number;
}) {
  const { ready, focus, path } = route;
  const same = check.stage === focus;
  const resting = check.profile.some((s) => s.rest);
  const onward = ready
    ? { href: '#/diploma', label: 'Continue to Diploma' }
    : !same
      ? { href: route.href, label: 'Continue to stage ' + (focus.number + 1) }
      : resting
        ? { href: '#/portfolio', label: 'Listen to a take' }
        : { href: '#/daily?routine', label: 'Regular practice' };
  const other = !same
    ? { href: '#/path', label: 'My next step' }
    : !path.finished
      ? {
          href: path.active.url,
          label: 'Stage ' + (path.active.number + 1) + ' · ' + path.active.title,
        }
      : { href: '#/diploma', label: 'Explore Diploma' };
  return (
    <CheckpointCard
      check={check}
      now={now}
      onward={onward}
      alternative={
        check.task && (
          <a className="text-link" href={other.href}>
            {other.label}
          </a>
        )
      }
    />
  );
}
