import { useProgressStore, dayStart } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import Icon from '../Icon.tsx';
import { journey } from './plan.ts';
import { rooms } from './course.ts';
import '../mastery/skills.css';
export default function EnsemblePrompt() {
  const state = useProgressStore().settings.ensemble;
  const now = usePracticeTime();
  if (!state?.active) return null;
  const { next, latest } = journey(state, now);
  if (!next || (latest && dayStart(latest.ts) === dayStart(now))) return null;
  return (
    <a className="fit-link" href={next.href}>
      <Icon name="song" size={19} />
      <span>
        <strong>{next.title}</strong>
        <small>
          {rooms[next.room].name} ·{' '}
          {next.next || (next.review && (next.done || next.waiting))
            ? '3–5 min'
            : 'Live project'}
        </small>
      </span>
      <Icon name="arrow" size={16} />
    </a>
  );
}
