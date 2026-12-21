import Icon from '../Icon.tsx';
import { finale } from './score.ts';
import {
  path,
  requiredPasses,
  reviewLabel,
  type Phase,
  type PathState,
} from './mastery.ts';
import './mastery.css';

export default function Path({
  state,
  completed,
  selected,
  onSelect,
  now,
}: {
  state: PathState;
  completed: number;
  selected: Phase;
  onSelect: (p: Phase) => void;
  now: number;
}) {
  const details: Record<Phase, string> = {
    Learn: completed ? completed + ' of ' + finale + ' parts' : 'Four phrases',
    Connect: state.joins.size + ' of 3 joins',
    Remember: state.recalled.size + ' of 4 phrases',
    Polish: state.polished ? 'Steady pulse' : 'Timing & touch',
    Perform: state.passes + ' of ' + requiredPasses + ' takes',
    Retain: state.due ? reviewLabel(state.due, now) : 'Spaced reviews',
  };
  return (
    <section className="mastery-path" aria-label="Song mastery">
      <div className="mastery-trail">
        {path.map((phase, i) => {
          const done =
            phase !== 'Retain' &&
            (phase === 'Learn'
              ? completed === finale
              : phase === 'Connect'
                ? state.joins.size === 3
                : phase === 'Remember'
                  ? state.recalled.size === 4
                  : phase === 'Polish'
                    ? state.polished
                    : state.passes === requiredPasses);
          return (
            <button
              key={phase}
              aria-pressed={phase === selected}
              data-done={done}
              onClick={() => onSelect(phase)}
            >
              <span>{done ? <Icon name="check" size={14} /> : i + 1}</span>
              <strong>{phase}</strong>
              <small>{details[phase]}</small>
            </button>
          );
        })}
      </div>
      {selected !== state.phase && (
        <button className="song-back" onClick={() => onSelect(state.phase)}>
          Return to your next step · {state.phase} <Icon name="arrow" size={15} />
        </button>
      )}
    </section>
  );
}
