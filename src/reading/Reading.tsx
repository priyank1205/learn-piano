import { phrases } from '../artistry/plan.ts';
import { entryFor } from '../curriculum/entry.ts';
import { useMemo, useRef, useState } from 'react';
import { useProgressStore } from '../store/index.ts';
import { asOf, usePracticeTime } from '../journey/usePracticeTime.ts';
import { useDailyLesson } from '../daily/lesson.ts';
import { midi } from '../midi.ts';
import Icon from '../Icon.tsx';
import { levels, bands, readingPlan, goal } from './levels.ts';
import { compose, newPage, type Page, type Part } from './music.ts';
import Reader from './Reader.tsx';
import '../first/first.css';
import './reading.css';

export interface Round {
  page: Page;
  fresh: boolean;
  bpm: number;
  preview: boolean;
  part: Part;
  bar?: number;
}
type Plan = ReturnType<typeof readingPlan>;

function Levels({
  plan,
  choose,
  close,
  current,
}: {
  plan: Plan;
  choose: (index: number, fresh?: boolean) => void;
  close: () => void;
  current: number;
}) {
  return (
    <div className="read-map">
      <div className="section-head">
        <h1>Sight-reading</h1>
        <button onClick={close}>
          <Icon name="previous" size={16} /> Back
        </button>
      </div>
      <p>
        Start anywhere. Learn a pattern, then read three new scores on MIDI to clear a
        level. Each score gets one first take.
      </p>
      <div className="read-route">
        <div>
          <small>
            {plan.finished
              ? 'Your path is complete'
              : 'Up next · Level ' + (plan.next.index + 1)}
          </small>
          <h2>{plan.next.level.title}</h2>
        </div>
        <button
          className="primary"
          onClick={() => choose(plan.next.index, !!plan.next.count)}
        >
          {plan.finished ? 'New score' : 'Continue'} <Icon name="arrow" />
        </button>
      </div>
      {plan.due && (
        <button onClick={() => choose(plan.due!.index, true)}>
          <Icon name="repeat" /> Today’s review · {plan.due.level.title}
        </button>
      )}
      {bands.map((band, i) => (
        <details key={band} open={Math.floor(current / 6) === i}>
          <summary>
            <span>0{i + 1}</span> {band}
            <small>
              {plan.progress.slice(i * 6, i * 6 + 6).filter((p) => p.done).length} / 6
            </small>
            <Icon name="next" size={16} />
          </summary>
          {plan.progress.slice(i * 6, i * 6 + 6).map((p) => (
            <button
              className="read-choice"
              key={p.level.id}
              aria-current={current === p.index ? 'step' : undefined}
              onClick={() => choose(p.index)}
            >
              <span>{p.index + 1}</span>
              <div>
                {p.level.title}
                <small>
                  {p.level.bars} bars ·{' '}
                  {p.level.bpm ? p.level.bpm + ' bpm' : 'At your pace'}
                  {p.last?.reading &&
                    ' · Last read ' +
                      Math.round(p.last.reading.accuracy * 100) +
                      '% notes'}
                </small>
              </div>
              {p.done ? (
                <Icon name="check" />
              ) : (
                <small>
                  {p.count} / {goal}
                </small>
              )}
            </button>
          ))}
        </details>
      ))}
      <p>
        Levels 1–6 wait for you. From level 7, aim for 90% correct notes and 85% on time
        at the target tempo. Hold long notes and leave room for rests. A slower read is
        practice.
      </p>
      <p>
        After the last level, keep testing with new scores here and unfamiliar printed
        pieces across different styles. Ask a teacher to listen for phrasing and balance.
      </p>
    </div>
  );
}

export default function Reading({
  level: chosen,
  assess = false,
}: {
  level?: string | null;
  assess?: boolean;
}) {
  const daily = useDailyLesson();
  const { sessions, settings } = useProgressStore();
  const now = usePracticeTime();
  const from = entryFor(settings, 'reading');
  const plan = useMemo(
    () => readingPlan(sessions, asOf(now, sessions), from),
    [sessions, now, from]
  );
  const visit = useRef<string>(undefined);
  const [seen] = useState(
    () =>
      new Set([
        ...phrases(settings.independent),
        ...(settings.skillPages ?? []).map((p) => p.item),
        ...sessions.flatMap((row) =>
          (row.studies ?? []).flatMap((a) => (a.reading ? [a.reading.phrase] : []))
        ),
      ])
  );
  const [round, set] = useState<Round>(() => {
    const { level, attempts, last } = daily
      ? plan.progress[daily.pick.index]!
      : (plan.progress.find((p) => p.level.id === chosen) ?? plan.next);
    // Rebuild the exact bar on a return after a miss, once. A saved
    // practice run or a generator change moves on to a different score.
    if (
      !assess &&
      last?.result === 'retry' &&
      last === attempts.at(-1) &&
      last.reading?.bar !== undefined
    ) {
      const page = compose(level, last.reading.seed);
      if (page.phrase === last.reading.phrase)
        return {
          page,
          part: 'both',
          bar: last.reading.bar,
          bpm: Math.max(36, (last.bpm ?? 60) - 12),
          fresh: false,
          preview: daily?.preview ?? !midi.connectedInput,
        };
    }
    const fresh = assess || !!attempts.length;
    return {
      page: newPage(level, seen, !fresh),
      part: 'both',
      bpm: level.bpm || 60,
      fresh,
      preview: daily?.preview ?? !midi.connectedInput,
    };
  });
  const [revision, bump] = useState(0);
  const [onBack, show] = useState<() => void>();
  const index = levels.indexOf(round.page.level);

  function change(next: Round) {
    seen.add(round.page.phrase);
    set(next);
    bump((n) => n + 1);
    show(undefined);
    window.scrollTo(0, 0);
  }
  function choose(n: number, fresh = false, speed?: number, preview = round.preview) {
    seen.add(round.page.phrase);
    const level = levels[n]!;
    const page = newPage(level, seen, !fresh && !plan.progress[n]!.attempts.length);
    change({ page, preview, fresh, part: 'both', bpm: speed ?? (level.bpm || 60) });
  }
  return (
    <section className="reading">
      {onBack && (
        <Levels
          plan={plan}
          current={index}
          choose={choose}
          close={() => {
            onBack();
            show(undefined);
            window.scrollTo(0, 0);
          }}
        />
      )}
      <Reader
        browsing={!!onBack}
        key={revision}
        round={round}
        plan={plan}
        index={index}
        change={change}
        choose={choose}
        visit={visit}
        openMap={(resume) => {
          show(() => resume ?? (() => {}));
          window.scrollTo(0, 0);
        }}
      />
    </section>
  );
}
