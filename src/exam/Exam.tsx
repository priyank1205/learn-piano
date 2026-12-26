import { useRef, useState } from 'react';
import { journey } from '../curriculum/progress.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import Icon, { type IconName } from '../Icon.tsx';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { useProgressStore } from '../store/index.ts';
import { outline } from './draw.ts';
import Prepare from './Prepare.tsx';
import Paper from './Paper.tsx';
import {
  examPlan,
  papers,
  paperNames,
  RECHECK_DAYS,
  WINDOW_DAYS,
  type Paper as Kind,
  type Standing,
} from './plan.ts';
import Review from './Review.tsx';
import '../first/first.css';
import '../reading/reading.css';
import './exam.css';

const icons: Record<Kind, IconName> = {
  technique: 'piano',
  reading: 'song',
  piece: 'sparkle',
  ear: 'ear',
};
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
const pct = (n: number) => Math.round(n * 100) + '%';

function standingText(s: Standing) {
  if (s.level === 'confirmed') return 'Confirmed on ' + day.format(s.passes.at(-1));
  if (s.opensAt !== undefined)
    return 'Passed. Confirm it with new material from ' + day.format(s.opensAt);
  if (s.count) return s.count + ' of ' + papers.length + ' papers passed';
  if (s.level === 'passed') return 'Ready to confirm with new material';
  return 'Not taken yet';
}

function Papers({ current }: { current: Standing }) {
  const about = outline(current.stage);
  return (
    <div className="ex-papers">
      {current.status.map(({ paper, last, passed, repair, open }) => (
        <section key={paper} data-passed={passed}>
          <Icon name={passed ? 'check' : icons[paper]} size={22} />
          <div>
            <h2>{paperNames[paper]}</h2>
            <p>{repair?.title ?? about[paper]}</p>
            {!repair && <Prepare kind={paper} stage={current.stage} />}
            {last && (
              <small>
                {day.format(last.ts)} · {pct(last.exam.accuracy)} notes
                {last.exam.pulse !== undefined &&
                  ' · ' + pct(last.exam.pulse) + ' on time'}
              </small>
            )}
          </div>
          {repair && !repair.ready ? (
            <a
              className={repair.waiting ? 'text-link' : 'action primary'}
              href={repair.href}
            >
              {repair.waiting
                ? 'See next step'
                : repair.phase === 'return'
                  ? 'Check recall'
                  : 'Practise'}
            </a>
          ) : open ? (
            <a
              className={current.next === paper ? 'action primary' : 'action'}
              href={'#/exam?stage=' + current.stage + '&paper=' + paper}
            >
              {repair ? 'Retest' : 'Open'}
            </a>
          ) : (
            <small>Passed</small>
          )}
        </section>
      ))}
    </div>
  );
}

export default function Exam({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const clock = usePracticeTime();
  // The shared clock moves once a minute. A result saved since then still counts.
  const [updated, refresh] = useState(0);
  const now = Math.max(clock, updated);
  const saved = () => refresh(Date.now());
  const visitRef = useRef<string | undefined>(undefined);
  const path = journey(s.settings, s.sessions, now);
  const plan = examPlan(s.sessions, now, path.active.number, path.start);
  const chosen = plan.stages.find((x) => x.stage === query.get('stage'));
  const current = chosen ?? plan.current;
  const stage = syllabus[current.number]!;
  const kind = papers.find((p) => p === query.get('paper'));
  const review = query.has('review');
  const title = 'Stage ' + (current.number + 1) + ' · ' + stage.title;
  if (s.status !== 'ready')
    return (
      <p role="status">
        {s.status === 'error'
          ? 'Couldn’t load practice history. Please reload.'
          : 'Checking your progress…'}
      </p>
    );

  return (
    <section className="reading exam">
      <div className="read-top">
        <span>
          {kind || review ? (
            <a className="text-link" href={'#/exam?stage=' + current.stage}>
              <Icon name="previous" size={15} /> Stage exams
            </a>
          ) : (
            'Stage exams'
          )}
        </span>
        <a
          href={review ? '#/planner' : '#/exam?review'}
          className="text-link"
          aria-current={review ? 'page' : undefined}
        >
          {review ? 'Your plan' : 'Ask a teacher'} <Icon name="arrow" size={15} />
        </a>
      </div>
      {review ? (
        <Review now={now} saved={saved} />
      ) : kind ? (
        <Paper
          key={query.toString()}
          status={current.status.find((x) => x.paper === kind)!}
          practice={query.has('repair')}
          stage={current.stage}
          kind={kind}
          title={title}
          visitRef={visitRef}
          saved={saved}
          next={current.status.find((x) => x.open && x.paper !== kind)?.paper}
        />
      ) : (
        <>
          <h1>Can you do it on something new?</h1>
          <p>
            Four short papers on material you haven’t practised here. No key lights, no
            example and one take each. Take one a day or all four together.
          </p>
          <div className="read-route">
            <div>
              <small>{standingText(current)}</small>
              <h2>{title}</h2>
              <p>{stage.goal}</p>
            </div>
            <label className="ex-pick">
              Stage
              <select
                value={current.stage}
                onChange={(e) => {
                  window.location.hash = '#/exam?stage=' + e.target.value;
                }}
              >
                {plan.stages.map((x) => (
                  <option key={x.stage} value={x.stage}>
                    {x.number + 1}. {syllabus[x.number]!.title}
                    {x.level === 'confirmed'
                      ? ' · Confirmed'
                      : x.level === 'passed'
                        ? ' · Passed'
                        : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Papers current={current} />
          <details className="read-tools">
            <summary>How exams are marked</summary>
            <p>
              Every paper is drawn fresh and graded by the same timing rules as your
              lessons. Technique and reading need 90% of the notes and 85% on time. The
              unseen piece needs 80% on time. Playing by ear needs 75%.
            </p>
            <p>
              Pass all four within {WINDOW_DAYS} days to pass the stage. Pass a second set
              at least {RECHECK_DAYS} days later and the stage is confirmed. A paper you
              miss gets a short practice step. Play the passage without lights and repeat
              it on a later day before taking a fresh paper.
            </p>
            <p>
              Your keyboard sends the same loudness for every note, so dynamics are never
              marked. For touch, phrasing and style, ask a teacher. The unseen piece uses
              a simplified layout with one written voice per hand. The app only knows
              which pieces you have opened here.
            </p>
          </details>
        </>
      )}
    </section>
  );
}
