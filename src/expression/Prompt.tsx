import { useProgressStore, dayStart } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import Icon from '../Icon.tsx';
import { planFor } from './plan.ts';
import { nameOf } from './course.ts';
import '../mastery/skills.css';
export default function Prompt() {
  const state = useProgressStore().settings.musicality?.expression;
  const now = usePracticeTime();
  if (!state?.active) return null;
  const p = planFor(state, now);
  if ((!p.next && !p.concert) || (p.latest && dayStart(p.latest.ts) === dayStart(now)))
    return null;
  return (
    <a className="fit-link" href={p.url}>
      <Icon name="waveform" size={19} />
      <span>
        <strong>{p.title}</strong>
        <small>
          Expressive mastery ·{' '}
          {p.next
            ? nameOf(p.next.topic) + ' · ' + (p.next.fresh ? 'Longer phrase' : '3–5 min')
            : 'Complete performance'}
        </small>
      </span>
      <Icon name="arrow" size={16} />
    </a>
  );
}
