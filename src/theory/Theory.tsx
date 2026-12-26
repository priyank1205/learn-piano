import { entryFor } from '../curriculum/entry.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLessonSaving, useDailyLesson } from '../daily/lesson.ts';
import Icon from '../Icon.tsx';
import { asOf, usePracticeTime } from '../journey/usePracticeTime.ts';
import { useProgressStore } from '../store/index.ts';
import { songUrl } from '../song/catalog.ts';
import { build, keep, updateTheory, type Work } from './check.ts';
import {
  chapters,
  independent,
  theoryPlan,
  topics,
  type Check,
  type Plan,
  type Prediction,
  type Topic,
} from './course.ts';
import { pretty, type Lesson } from './music.ts';
import { useListen } from './useListen.ts';
import Explore, { Phrase } from './Explore.tsx';
import Apply from './Apply.tsx';
import Writer from './Writer.tsx';
import '../first/first.css';
import '../reading/reading.css';
import './theory.css';

type Phase = 'explore' | 'predict' | 'apply' | 'done';
type Location = { index: number; variant: number; phase: Phase; prediction?: Prediction };
const writer = '#/theory?write';

function Contents({
  plan,
  at,
  go,
  back,
}: {
  plan: Plan;
  at: number;
  go: (index: number) => void;
  back: () => void;
}) {
  const [query, search] = useState('');
  const filter = query.trim().toLowerCase();
  return (
    <div className="read-map th-map">
      <div className="section-head">
        <h1>Music theory</h1>
        <button onClick={back}>
          <Icon name="previous" /> Back
        </button>
      </div>
      <div className="read-route">
        <div>
          <small>
            {plan.completed} of {topics.length} applied
          </small>
          <h2>{plan.next.topic.title}</h2>
        </div>
        <button className="primary" onClick={() => go(plan.next.index)}>
          Continue <Icon name="arrow" />
        </button>
      </div>
      <p>
        Choose any lesson. Solve a question and use the idea without hints to mark it
        applied. Revisit it later to check what stuck.
      </p>
      <input
        type="search"
        aria-label="Find a lesson"
        placeholder="Find a lesson"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {chapters.map(([chapter], i) => {
        const group = plan.progress.filter((p) => p.topic.chapterIndex === i);
        const matches = group.filter((p) =>
          (chapter + ' ' + p.topic.title + ' ' + p.topic.id)
            .toLowerCase()
            .includes(filter)
        );
        if (!matches.length) return null;
        return (
          <details key={chapter} open={!!filter || group.some((p) => p.index === at)}>
            <summary>
              <span>0{i + 1}</span>
              {chapter}
              <small>
                {group.filter((p) => p.passed).length} / {group.length}
              </small>
              <Icon name="next" />
            </summary>
            {matches.map((p) => (
              <button
                className="read-choice"
                key={p.topic.id}
                aria-current={p.index === at ? 'step' : undefined}
                onClick={() => go(p.index)}
              >
                <span>{p.index + 1}</span>
                <div>
                  {p.topic.title}
                  <small>
                    {p.pending
                      ? 'In progress'
                      : p.due >= 0
                        ? 'Ready to review'
                        : p.days > 1
                          ? 'Recalled on ' + p.days + ' days'
                          : p.passed
                            ? 'Applied'
                            : p.last
                              ? 'Practised · Try again'
                              : 'Explore'}
                  </small>
                </div>
                {p.passed ? <Icon name="check" /> : <Icon name="next" />}
              </button>
            ))}
          </details>
        );
      })}
      {filter &&
        !plan.progress.some((p) =>
          (p.topic.chapter + ' ' + p.topic.title + ' ' + p.topic.id)
            .toLowerCase()
            .includes(filter)
        ) && <p>No matching lesson. Try “chord” or “minor”.</p>}
      <a className="text-link" href="#/musicianship">
        Apply harmony by ear →
      </a>
      <a className="text-link" href={writer}>
        Write four bars <Icon name="arrow" />
      </a>
    </div>
  );
}

function Predict({
  l,
  earlier,
  next,
  miss,
}: {
  l: Lesson;
  earlier?: Prediction;
  next: (answer: Prediction) => void;
  miss: () => void;
}) {
  const [selected, set] = useState<string>();
  const [seen, reveal] = useState(false);
  const right = selected === l.correct;
  const answered = right || seen;
  return (
    <>
      <div className="th-panel">
        <small>Make a prediction</small>
        <h2>{pretty(l.question)}</h2>
        <div className="th-options">
          {l.choices.map((c) => (
            <button
              key={c}
              disabled={answered}
              aria-pressed={c === selected}
              data-wrong={!right && selected === c}
              data-correct={answered && c === l.correct}
              onClick={() => {
                set(c);
                if (c !== l.correct) miss();
              }}
            >
              {pretty(c)}
              {answered && c === l.correct && <Icon name="check" />}
            </button>
          ))}
        </div>
        <div role="status">
          {(selected || seen) && (
            <p>
              {!answered ? 'Try another answer. ' : ''}
              {pretty(l.why)}
            </p>
          )}
        </div>
      </div>
      <div className="th-actions th-forward">
        {answered ? (
          <button
            className="primary"
            onClick={() => next(seen ? 'shown' : (earlier ?? 'first'))}
          >
            {l.rhythm ? 'Build the rhythm' : 'Take it to the piano'} <Icon name="arrow" />
          </button>
        ) : (
          <button
            onClick={() => {
              reveal(true);
              miss();
            }}
          >
            Explain the answer
          </button>
        )}
      </div>
    </>
  );
}

function Result({
  check,
  l,
  topic,
  move,
  next,
  again,
}: {
  check: Check;
  l: Lesson;
  topic: Topic;
  move: string;
  next: () => void;
  again: () => void;
}) {
  const p = useListen();
  const daily = useDailyLesson();
  const clean = independent(check);
  const transfer =
    topic.id === 'motif' || topic.id === 'form' || topic.id === 'half'
      ? {
          url: songUrl('fur-elise', 'classical'),
          text: 'Find the opening motif in Für Elise',
        }
      : topic.chapterIndex === 1
        ? { url: '#/reading', text: 'Read a rhythm on the staff' }
        : topic.chapterIndex <= 2
          ? { url: '#/ear', text: 'Try it by ear' }
          : { url: writer, text: 'Try your own four bars' };
  return (
    <>
      <div className="th-panel">
        <small>
          {clean ? 'Applied independently' : 'Practice complete'} ·{' '}
          {check.source === 'midi'
            ? 'MIDI'
            : check.source === 'screen'
              ? 'On screen'
              : 'Rhythm grid'}
        </small>
        <h2>
          {clean
            ? 'You put it into practice'
            : check.prediction !== 'first'
              ? 'Try a fresh question'
              : check.mistakes
                ? 'You found the pattern'
                : 'Ready without a hint?'}
        </h2>
        <p>{pretty(l.why)}</p>
        <Phrase
          cells={l.target}
          beat={!!l.rhythm}
          active={p.index}
          pick={(i) => void p.hear([l.target[i]!], 80, !!l.rhythm, i)}
        />
        <div className="th-actions">
          <button
            disabled={p.busy}
            onClick={() =>
              p.playing
                ? p.halt()
                : void p.hear(l.target, topic.id === 'compound' ? 60 : 80, !!l.rhythm)
            }
          >
            <Icon name={p.playing ? 'pause' : 'sound'} />
            {p.playing ? 'Stop' : 'Hear the pattern'}
          </button>
          {!daily && (
            <a className="text-link" href={transfer.url}>
              {transfer.text}
              <Icon name="arrow" size={15} />
            </a>
          )}
        </div>
        {p.issue && <p role="alert">{p.issue}</p>}
      </div>
      <p>
        {daily?.preview
          ? 'On-screen preview · Connect MIDI in daily practice to save your result.'
          : clean
            ? 'Come back for a spaced review. A new example will check the same idea.'
            : 'For an independent check, answer and play without hints or corrections.'}
      </p>
      {daily ? (
        <div className="th-actions">
          <button className="primary" onClick={daily.leave}>
            Continue daily <Icon name="arrow" />
          </button>
          <button onClick={again}>Another example</button>
        </div>
      ) : (
        <div className="th-actions">
          <button className="primary" onClick={clean ? next : again}>
            {clean ? move : 'Try again'} <Icon name="arrow" />
          </button>
          <button onClick={clean ? again : next}>
            {clean ? 'Another example' : 'Move on'}
          </button>
          <a className="text-link" href="#/">
            Finish for today
          </a>
        </div>
      )}
    </>
  );
}

function Course({ requested }: { requested: string | null }) {
  const daily = useDailyLesson();
  const state = useProgressStore();
  const now = asOf(usePracticeTime(), state.sessions);
  const from = entryFor(state.settings, 'theory');
  const plan = useMemo(
    () => theoryPlan(state.settings.theory, state.sessions, now, from),
    [state.settings.theory, state.sessions, now, from]
  );
  const [loc, locate] = useState<Location>(() => {
    const p = plan.progress.find((p) => p.topic.id === requested) ?? plan.next;
    return {
      index: p.index,
      variant: p.variant,
      prediction: p.pending?.prediction,
      phase: p.pending?.phase ?? 'explore',
    };
  });
  const [map, browse] = useState(false);
  const visit = useRef<string>(undefined);
  const [report, finish] = useState<{ check: Check; work: Work }>();
  const [saving, wait] = useState(false);
  useLessonSaving(saving);
  const [error, fail] = useState('');
  const [revision, bump] = useState(0);
  const { index, variant, phase, prediction } = loc;
  const topic = topics[index]!;
  const l = useMemo(() => build(topic, variant), [topic, variant]);
  const entry = plan.progress[index]!;
  const following =
    plan.progress.find((p) => p.index > index && !p.passed) ??
    plan.progress.find((p) => p.index !== index && !p.passed);
  const move = following ? 'Next · ' + following.topic.title : 'All lessons';
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [phase, index, map, revision]);

  function remember(
    answer?: Prediction,
    step: 'predict' | 'apply' = 'predict',
    assisted = false
  ) {
    if (daily?.preview) return;
    void updateTheory({
      pending: {
        id: topic.id,
        ts: Date.now(),
        variant,
        prediction: answer,
        phase: step,
        assisted,
      },
    }).catch(() => fail('Couldn’t save your place. You can keep practising.'));
  }
  function go(i: number, check = false) {
    const dst = plan.progress[i]!;
    const previous = dst.pending?.prediction;
    locate({
      index: i,
      variant: dst.variant,
      phase: check ? 'predict' : (dst.pending?.phase ?? 'explore'),
      prediction: previous,
    });
    finish(undefined);
    browse(false);
    fail('');
    bump((n) => n + 1);
  }
  async function save(check: Check, work: Work) {
    wait(true);
    fail('');
    try {
      if (!daily?.preview)
        visit.current = await keep(check, work, visit.current, daily?.write);
      daily?.record(!daily.preview && independent(check) ? 'pass' : 'practice');
    } catch {
      fail('Your result couldn’t be saved.');
    } finally {
      wait(false);
    }
  }
  function complete(work: Work) {
    const check: Check = {
      id: topic.id,
      variant,
      source: work.source,
      prediction: prediction ?? 'shown',
      helped: work.helped || !!entry.pending?.assisted,
      mistakes: work.mistakes,
      ts: Date.now(),
    };
    finish({ check, work });
    locate({ ...loc, phase: 'done' });
    void save(check, work);
  }
  if (map) return <Contents plan={plan} at={index} go={go} back={() => browse(false)} />;
  return (
    <>
      <div className="read-top">
        <span>
          Music theory <i /> {index + 1} of {topics.length}
        </span>
        {!daily && (
          <button disabled={saving} onClick={() => browse(true)}>
            All lessons <Icon name="next" size={15} />
          </button>
        )}
      </div>
      <div className="read-head th-header">
        <div>
          <small>{topic.chapter}</small>
          <h1>{topic.title}</h1>
        </div>
        <div className="th-steps" aria-label="Lesson steps">
          {['Explore', 'Predict', l.rhythm ? 'Build' : 'Play'].map((s, i) => (
            <span
              key={s}
              data-lit={i <= ['explore', 'predict', 'apply', 'done'].indexOf(phase)}
            >
              {s}
            </span>
          ))}
        </div>
      </div>
      <div className="th-body" key={revision}>
        {phase === 'apply' && (entry.pending?.assisted || prediction !== 'first') && (
          <small>Practice mode · Try a fresh check after this one.</small>
        )}
        {phase === 'explore' && (
          <Explore
            topic={topic}
            l={l}
            next={() => {
              remember(prediction);
              locate({ ...loc, phase: 'predict' });
            }}
          />
        )}
        {phase === 'predict' && (
          <Predict
            l={l}
            earlier={prediction}
            miss={() => {
              remember('retry');
              locate({ ...loc, prediction: 'retry' });
            }}
            next={(answer) => {
              remember(answer, 'apply');
              locate({ ...loc, phase: 'apply', prediction: answer });
            }}
          />
        )}
        {phase === 'apply' && (
          <Apply
            topic={topic}
            l={l}
            complete={complete}
            markPractice={() => {
              if (!entry.pending?.assisted) remember(prediction, 'apply', true);
            }}
          />
        )}
        {phase === 'done' &&
          report &&
          (saving ? (
            <p role="status">Saving your work…</p>
          ) : error ? (
            <div className="th-actions">
              <button onClick={() => void save(report.check, report.work)}>
                Retry save
              </button>
              <button onClick={() => fail('')}>Continue without saving</button>
            </div>
          ) : (
            <Result
              check={report.check}
              l={l}
              topic={topic}
              move={move}
              next={() => (following ? go(following.index) : browse(true))}
              again={() => go(index, true)}
            />
          ))}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="th-footer">
        {phase !== 'explore' && (
          <button
            disabled={saving}
            onClick={() => {
              if (phase === 'done') go(index);
              else {
                const prior = phase === 'apply' ? 'shown' : prediction;
                remember(prior);
                locate({ ...loc, phase: 'explore', prediction: prior });
              }
            }}
          >
            <Icon name="previous" size={14} /> Explore again
          </button>
        )}
        {phase === 'explore' && entry.passed && (
          <span className="th-quiet">
            Applied · {entry.days} {entry.days === 1 ? 'day' : 'days'}
          </span>
        )}
        {!daily && plan.review && plan.review.index !== index && (
          <button disabled={saving} onClick={() => go(plan.review!.index, true)}>
            Review · {plan.review.topic.title}
          </button>
        )}
        {!daily && (
          <a className="text-link" href={writer}>
            <Icon name="song" size={16} /> Write four bars <Icon name="arrow" size={15} />
          </a>
        )}
      </div>
    </>
  );
}

export default function Theory({ query }: { query: URLSearchParams }) {
  return (
    <section className="reading th">
      {query.has('write') ? (
        <Writer />
      ) : (
        <Course key={query.get('lesson')} requested={query.get('lesson')} />
      )}
    </section>
  );
}
