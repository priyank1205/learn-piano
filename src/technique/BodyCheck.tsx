import { useProgressStore } from '../store/index.ts';
import { useState } from 'react';
import { areas, forLesson, resetFor, type Area } from './movement.ts';
import type { Lesson } from './course.ts';

export function BodyCheck({ lesson }: { lesson: Lesson }) {
  const { settings } = useProgressStore();
  const movement = forLesson(lesson);
  const last = settings.technique?.movement?.find((e) => e.id === movement.id);
  const [spot, set] = useState<Area | undefined>(
    last?.after === 'tense' ? last.area : undefined
  );
  return (
    <div className="tc-body">
      <strong>Where do you notice effort?</strong>
      <div className="tc-row tc-center">
        {areas.map((a) => (
          <button
            key={a}
            aria-pressed={spot === a}
            onClick={() => set(spot === a ? undefined : a)}
          >
            {a}
          </button>
        ))}
      </div>
      <p role="status">{spot ? resetFor[spot] : movement.reset}</p>
      <small>Resume only if comfortable.</small>
    </div>
  );
}
