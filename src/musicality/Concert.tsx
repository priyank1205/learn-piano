import { useProgressStore } from '../store/index.ts';
import { compactScore } from '../keyboard/range.ts';
import { courses } from '../song/course/plan.ts';
import { passage, performanceClip } from '../song/course/music.ts';
import { trainingUrl } from '../performance/plan.ts';
import { arcs, type ArtLesson } from './artistry.ts';
import { artSelection } from './interpretation.ts';
import type { Sound } from './useSound.ts';
import Icon from '../Icon.tsx';

export default function Concert({
  lesson,
  sound,
  busy,
  silence,
}: {
  lesson: ArtLesson;
  sound: Sound;
  busy: boolean;
  silence: () => void;
}) {
  const { song } = lesson;
  const arc = arcs[song]!;
  const course = courses[song];
  const compact = compactScore(useProgressStore().settings);
  const full = { ...artSelection(lesson, compact), from: 1, to: course.bars };
  return (
    <details
      className="coach-info concert-arc"
      onToggle={(e) => {
        if (!e.currentTarget.open && sound.track?.startsWith('arc-')) sound.stop();
      }}
    >
      <summary>Take it to the whole piece · {course.bars} bars</summary>
      <p>
        Hear these three places in order. Decide which one needs the most contrast. The
        examples use the plain score.
      </p>
      {arc.points.map(([bar, idea]) => {
        const span = { from: bar, to: Math.min(bar + 2, course.bars) };
        const key = 'arc-' + bar;
        return (
          <article key={bar}>
            <button
              disabled={busy || sound.busy}
              onClick={() => {
                silence();
                if (sound.track !== key)
                  void sound.play(
                    key,
                    performanceClip(
                      passage(song, span, 'together', compact),
                      Math.round(0.82 * course.tempo)
                    )
                  );
              }}
            >
              <Icon name={sound.track === key ? 'pause' : 'sound'} size={16} />
              {sound.track === key ? 'Stop' : 'Bar ' + bar}
            </button>
            <p>{idea}</p>
          </article>
        );
      })}
      <p>Play through once. Before sharing your plan, ask a listener “{arc.ask}”</p>
      <p>
        <a className="text-link" href={trainingUrl(full, 'recital')}>
          Set up a full mock recital <Icon name="arrow" size={15} />
        </a>
      </p>
    </details>
  );
}
