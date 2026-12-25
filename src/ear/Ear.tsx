import { entryFor } from '../curriculum/entry.ts';
import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { useDailyLesson } from '../daily/lesson.ts';
import { midi } from '../midi.ts';
import { useProgressStore } from '../store/index.ts';
import { asOf, usePracticeTime } from '../journey/usePracticeTime.ts';
import { earPlan, lessons } from './lessons.ts';
import { draw, generate } from './music.ts';
import type { Round } from './useEar.ts';
import Practice from './Practice.tsx';
import '../first/first.css';
import '../reading/reading.css';
import './ear.css';

const Lab = lazy(() => import('./Lab.tsx'));

function Guided({ chosen, assess }: { chosen?: string | null; assess?: boolean }) {
  const daily = useDailyLesson();
  const { sessions, settings } = useProgressStore();
  const now = usePracticeTime();
  const from = entryFor(settings, 'ear');
  const plan = useMemo(
    () => earPlan(sessions, asOf(now, sessions), from),
    [sessions, now, from]
  );
  const visitRef = useRef<string>(undefined);
  const [round, setRound] = useState<Round>(() => {
    const { lesson, heard, last } = daily
      ? plan.progress[daily.pick.index]!
      : (plan.progress.find((p) => p.lesson.id === chosen) ?? plan.next);
    const preview = daily?.preview ?? !midi.connectedInput;
    // Resume the exact short section when the previous MIDI take
    // found a weak spot. Only a new full take can earn another pass.
    if (!assess && last?.result === 'retry' && last.ear?.bar !== undefined) {
      const item = generate(lesson, last.ear.seed);
      const bar = last.ear.bar;
      if (item.fingerprint === last.ear.fingerprint && bar >= 0 && bar * 4 < item.beats)
        return {
          item,
          preview,
          part: 'full',
          bar: item.beats > 4 ? bar : undefined,
          assisted: true,
          slow: true,
        };
    }
    return {
      item: draw(lesson, heard, last?.ear?.fingerprint, !last && !assess),
      part: 'full',
      preview,
    };
  });
  const [revision, bump] = useState(0);
  const index = lessons.findIndex((lesson) => lesson.id === round.item.lesson.id);
  function change(next: Round) {
    setRound(next);
    bump((n) => n + 1);
    window.scrollTo(0, 0);
  }
  function choose(n: number, preview = round.preview) {
    const p = plan.progress[n]!;
    const item = draw(
      p.lesson,
      p.heard,
      n === index ? round.item.fingerprint : p.last?.ear?.fingerprint
    );
    change({ item, preview, part: 'full' });
  }
  return (
    <Practice
      key={revision}
      round={round}
      index={index}
      plan={plan}
      choose={choose}
      change={change}
      visitRef={visitRef}
    />
  );
}

export default function Ear({
  lab,
  lesson,
  assess,
}: {
  lab: boolean;
  lesson?: string | null;
  assess?: boolean;
}) {
  return (
    <section className="reading ear-training">
      {lab ? (
        <Suspense fallback={<p>Opening your listening space…</p>}>
          <Lab />
        </Suspense>
      ) : (
        <Guided chosen={lesson} assess={assess} />
      )}
    </section>
  );
}
