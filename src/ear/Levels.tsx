import Icon from '../Icon.tsx';
import { chapters, type EarPlan } from './lessons.ts';
export function Levels({
  plan,
  current,
  choose,
  close,
}: {
  plan: EarPlan;
  current: number;
  choose: (n: number) => void;
  close: () => void;
}) {
  return (
    <div className="ear-map read-map">
      <div className="section-head">
        <h1>Ear training</h1>
        <button onClick={close}>
          <Icon name="previous" size={16} /> Back
        </button>
      </div>
      <p>
        Pick any starting point. Hum what you hear, then find it on the piano. Hints, slow
        playback and extra listens are always available for practice.
      </p>
      <div className="read-route">
        <div>
          <small>
            {plan.finished
              ? 'Your path is complete'
              : 'Next · Level ' + (plan.next.index + 1)}
          </small>
          <h2>{plan.next.lesson.title}</h2>
        </div>
        <button className="primary" onClick={() => choose(plan.next.index)}>
          {plan.finished ? 'Play again' : 'Continue'} <Icon name="arrow" />
        </button>
      </div>
      {plan.review && (
        <button onClick={() => choose(plan.review!.index)}>
          <Icon name="repeat" /> Today’s review · {plan.review.lesson.title}
        </button>
      )}
      {chapters.map((title, i) => {
        const group = plan.progress.slice(i * 5, i * 5 + 5);
        return (
          <details key={title} open={Math.floor(current / 5) === i}>
            <summary>
              <span>0{i + 1}</span>
              {title}
              <small>{group.filter((l) => l.done).length} / 5</small>
              <Icon name="next" size={16} />
            </summary>
            {group.map((p) => (
              <button
                key={p.lesson.id}
                className="read-choice"
                aria-current={p.index === current ? 'step' : undefined}
                onClick={() => choose(p.index)}
              >
                <span>{p.index + 1}</span>
                <div>
                  {p.lesson.title}
                  <small>
                    {p.lesson.bpm ? p.lesson.bpm + ' bpm' : 'At your pace'}
                    {p.check?.ear
                      ? p.check.result === 'pass'
                        ? ' · Last take passed'
                        : ' · Try again'
                      : ''}
                  </small>
                </div>
                {p.done ? (
                  <Icon name="check" />
                ) : (
                  <small>
                    {p.count} / {p.lesson.goal}
                  </small>
                )}
              </button>
            ))}
          </details>
        );
      })}
      <p>
        Clear each level with different unaided MIDI takes. The full song needs one
        playthrough. Next, play it from memory in three keys and try unfamiliar music.
      </p>
      <a className="text-link" href="#/musicianship">
        Hear one voice inside three →
      </a>
      <a className="text-link" href="#/ear?lab">
        Work out a recording of your own <Icon name="arrow" size={15} />
      </a>
    </div>
  );
}
