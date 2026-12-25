import { useProgressStore, dayStart } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import Icon from '../Icon.tsx';
import { readiness } from '../concert/plan.ts';
import { progress, selected } from './plan.ts';
import { rooms, sessionUrl } from './path.ts';
import '../mastery/skills.css';
export default function LivePrompt() {
  const { settings, sessions } = useProgressStore();
  const now = usePracticeTime();
  if (
    (!settings.live?.active && !settings.concert?.pinned) ||
    (settings.technique?.restAt && dayStart(settings.technique.restAt) === dayStart(now))
  )
    return null;
  const q = progress(settings.live, selected(settings.live), now);
  const key = settings.concert?.pinned;
  if (key && !(settings.live?.active && q.eventToday)) {
    const p = selected(settings.live, key);
    const c = readiness(settings, sessions, p, now);
    if (
      p.key === key &&
      !c.stop &&
      !c.wait &&
      (!c.live.today || c.invite || c.live.eventToday)
    )
      return (
        <a
          className="fit-link"
          href={c.live.eventToday ? sessionUrl(key, 'stage') : c.base}
        >
          <Icon name="check" size={19} />
          <span>
            <strong>
              {c.live.eventToday ? 'Prepare for today’s event' : c.next.action}
            </strong>
            <small>{p.title} · Concert readiness</small>
          </span>
          <Icon name="arrow" size={16} />
        </a>
      );
    if (q.p.key === key) return null;
  }
  if (!settings.live?.active || !q.next || (q.today && !q.eventToday)) return null;
  return (
    <a className="fit-link" href={sessionUrl(q.p.key, q.next)}>
      <Icon name="waveform" size={19} />
      <span>
        <strong>{q.title}</strong>
        <small>
          {q.p.title} · {rooms[q.next].label}
        </small>
      </span>
      <Icon name="arrow" size={16} />
    </a>
  );
}
