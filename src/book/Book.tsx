import { useRef, useState } from 'react';
import { journey } from '../curriculum/progress.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import Icon from '../Icon.tsx';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { useMidiState } from '../midi.ts';
import { useProgressStore } from '../store/index.ts';
import Player from './Player.tsx';
import { bookPlan, stepNames, type TuneProgress } from './progress.ts';
import { handsOf, stageIdOf, tuneById, tunes, tuneUrl, type Tune } from './tunes.ts';
import '../first/first.css';
import '../reading/reading.css';
import './book.css';

export function TuneRow({ progress, next }: { progress: TuneProgress; next: boolean }) {
  const { tune, passed, best, attempts, overdue } = progress;
  const status = passed
    ? overdue >= 0
      ? 'Play it again to keep it'
      : 'Passed at ' + best + ' bpm'
    : attempts.length
      ? 'Next · ' + stepNames[progress.next]
      : handsOf(tune) + ' · ' + tune.meter;
  return (
    <a className="tune-row" href={tuneUrl(tune)} data-done={passed} data-next={next}>
      <span className="tune-mark">
        <Icon name={passed ? 'check' : next ? 'play' : 'song'} size={15} />
      </span>
      <span>
        <strong>{tune.title}</strong>
        <small>{status}</small>
      </span>
      <Icon name="arrow" size={16} />
    </a>
  );
}

function Open({
  tune,
  onward,
  progress,
}: {
  tune: Tune;
  onward: { title: string; url: string };
  progress: TuneProgress;
}) {
  const device = useMidiState();
  const [preview, setPreview] = useState(!device.connectedInput);
  const visitRef = useRef<string | undefined>(undefined);
  const stage = syllabus.findIndex((s) => s.id === stageIdOf(tune));
  return (
    <div className="reading tune">
      <div className="read-top">
        <span>
          Tune book <i /> Stage {stage + 1} · {syllabus[stage]!.title}
        </span>
        <a className="text-link" href="#/tunes">
          All tunes <Icon name="next" size={15} />
        </a>
      </div>
      <Player
        tune={tune}
        progress={progress}
        preview={preview}
        setPreview={setPreview}
        visitRef={visitRef}
        after={
          <a className="action primary" href={onward.url}>
            Next · {onward.title} <Icon name="arrow" size={16} />
          </a>
        }
      />
    </div>
  );
}

export default function Book({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const clock = usePracticeTime();
  // Count a take that was saved since the clock last moved.
  const now = Math.max(clock, s.sessions.at(-1)?.endTs ?? 0);
  const plan = bookPlan(s.sessions, now);
  const map = journey(s.settings, s.sessions, now);
  const tune = tuneById(query.get('tune'));
  if (tune) {
    const at = tunes.indexOf(tune);
    // On the path, go wherever it leads. Otherwise stay with the book.
    const { active } = map;
    const open = plan.progress.filter((p) => !p.passed && p.tune !== tune);
    const other = (open.find((p) => tunes.indexOf(p.tune) > at) ?? open[0])?.tune;
    const onward =
      stageIdOf(tune) === active.stage.id && active.tune?.tune !== tune
        ? active
        : other
          ? { title: other.title, url: tuneUrl(other) }
          : { title: 'Your path', url: '#/path' };
    return (
      <Open key={tune.id} tune={tune} progress={plan.progress[at]!} onward={onward} />
    );
  }
  const stages = syllabus.filter((stage) => tunes.some((t) => stageIdOf(t) === stage.id));
  const here = map.active.stage.id;
  const next =
    plan.progress.find((p) => !p.passed && stageIdOf(p.tune) === here) ??
    plan.progress.find((p) => !p.passed);
  const due = plan.due[0];
  return (
    <div className="reading tune-book">
      <div className="read-head">
        <div>
          <small>Tune book</small>
          <h1>{tunes.length} tunes, one new thing at a time</h1>
        </div>
        <a className="text-link" href="#/path">
          Learning path <Icon name="arrow" size={16} />
        </a>
      </div>
      <p>
        Learn each hand slowly, put them together, then play with the beat. A tune is
        passed with nine notes in ten right and most of them on time, at 85% of full
        speed.
      </p>
      <div className="tune-lead">
        {next && (
          <a className="action primary" href={tuneUrl(next.tune)}>
            {next.attempts.length ? 'Carry on' : 'Start'} · {next.tune.title}{' '}
            <Icon name="arrow" size={16} />
          </a>
        )}
        {due && (
          <a className="action" href={tuneUrl(due.tune)}>
            <Icon name="repeat" size={16} /> Play again · {due.tune.title}
          </a>
        )}
        <small>
          {plan.passed} of {tunes.length} passed
        </small>
      </div>
      {stages.map((stage) => (
        <section className="tune-stage" key={stage.id}>
          <h2>
            <small>Stage {syllabus.indexOf(stage) + 1}</small>
            {stage.title}
          </h2>
          <div>
            {plan.progress
              .filter((p) => stageIdOf(p.tune) === stage.id)
              .map((p) => (
                <TuneRow key={p.tune.id} progress={p} next={p === next} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
