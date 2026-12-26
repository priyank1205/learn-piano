import { tracks, type CoachPlan } from '../daily/coach.ts';
import { skills } from '../first/profile.ts';
import { studies, levelName } from '../daily/etudes.ts';
import { barUrl } from '../song/skills/progress.ts';
import Icon from '../Icon.tsx';
import './mastery.css';
export default function Why({ plan }: { plan: CoachPlan }) {
  const a = plan.adaptation;
  const study = plan.etude && studies.get(plan.etude.id);
  if (study && plan.etude && !a)
    return (
      <details className="mastery-why">
        <summary>
          <Icon name="sparkle" size={16} />
          Why this plan?
          <span>
            {levelName(study.level)} · {plan.etude.pace} bpm
          </span>
          <Icon name="next" size={15} />
        </summary>
        <div>
          <p>{plan.etude.reason}</p>
          <small>
            {study.title} · {study.cues.length} moves
          </small>
        </div>
      </details>
    );
  if (!a || !plan.pick || !plan.place) return null;
  const track = plan.tune
    ? plan.tune.section
      ? 'Set piece'
      : 'Tune'
    : plan.rehearsal
      ? plan.rehearsal.kind === 'memory'
        ? 'From memory'
        : 'Practice loop'
      : tracks[plan.pick.track].name;
  const focus = plan.tune
    ? plan.tune.section
      ? 'Set piece'
      : 'Tune book'
    : a.apply
      ? 'Repertoire'
      : track;
  const order = (name: string) => (name === focus ? -1 : 0);
  return (
    <details className="mastery-why">
      <summary>
        <Icon name="sparkle" size={16} />
        Why this plan?
        <span>
          {study ? levelName(study.level) : 'Stage ' + a.stage} · {track}
        </span>
        <Icon name="next" size={15} />
      </summary>
      <div>
        <p>
          {plan.gentle ? 'A gentle return. Start with something familiar.' : a.warm}{' '}
          {a.focusReason ||
            plan.etude?.reason ||
            'A short phrase brings the focus back to the keys.'}
        </p>
        <small>
          {study?.title ?? skills[plan.focus]} · {a.pace} bpm to start
        </small>
        <ul>
          {a.evidence
            .toSorted((x, y) => order(x.name) - order(y.name))
            .map((e) => (
              <li key={e.name} data-main={e.name === focus}>
                <div>
                  <b>{e.name}</b>
                  <small>{e.name === focus ? 'Today' : e.label}</small>
                </div>
                <span>{e.title}</span>
                <small>{e.reason}</small>
              </li>
            ))}
        </ul>
        <a className="text-link" href="#/roadmap?skills">
          Check your six skills <Icon name="arrow" size={16} />
        </a>
        <a className="text-link" href={barUrl(plan.place)}>
          Open {a.work} <Icon name="arrow" size={16} />
        </a>
        <p>
          Only saved work changes the plan. Skips are fine. Listening checks and ideas you
          keep stay separate from MIDI passes.
        </p>
      </div>
    </details>
  );
}
