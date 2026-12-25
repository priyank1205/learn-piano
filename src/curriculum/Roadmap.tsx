import ProgrammeLink from '../recital/Link.tsx';
import { readiness } from '../concert/plan.ts';
import { progress as livePlan, selected as livePiece } from '../live/plan.ts';
import { journey as ensemblePlan } from '../ensemble/plan.ts';
import { planFor as expressionPlan } from '../expression/plan.ts';
import { diplomaPlan } from '../diploma/plan.ts';
import {
  courseOf,
  skillPlans,
  skillProfile,
  skillUrl,
  subjects,
} from '../mastery/skills.ts';
import SkillMap, { SkillsLink } from '../mastery/SkillMap.tsx';
import Why from '../mastery/Why.tsx';
import { coachedPlan, tracks } from '../daily/coach.ts';
import Icon from '../Icon.tsx';
import { useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { movementPlan } from '../technique/movement.ts';
import { artPlan } from '../musicality/artistry.ts';
import { barUrl, type Place } from '../song/skills/progress.ts';
import { piece, songIds } from '../song/catalog.ts';
import { examPlan } from '../exam/plan.ts';
import { stageUrl } from './syllabus.ts';
import { journey, stageNumber } from './progress.ts';
import '../reading/reading.css';
import './roadmap.css';

export default function Roadmap({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const now = usePracticeTime();
  const path = journey(s.settings, s.sessions, now);
  const { active } = path;
  const exam = examPlan(s.sessions, now, active.number, path.start);
  const selected = path.stages.find((p) => p.stage.id === query.get('stage')) ?? active;
  const course = courseOf(query.get('skill'));
  if (course || query.has('skills'))
    return (
      <SkillMap
        stage={selected}
        exam={exam.stages[selected.number]!}
        now={now}
        query={query}
        course={course}
      />
    );
  const plan = coachedPlan(s.settings, s.recentReps, s.sessions, now);
  const focus = plan.pick!;
  const bar: Place = plan.place ?? {
    song: 'fur-elise',
    bar: 1,
    full: true,
    compact: true,
  };
  const explored = new Set(
    Object.values(s.settings.barPractice ?? {})
      .filter(
        ({ point }) =>
          point.song === bar.song &&
          point.full === bar.full &&
          point.compact === bar.compact
      )
      .map(({ point }) => point.bar)
  ).size;

  const passed = exam.stages.filter((x) => x.level !== 'open').length;
  const examText = passed
    ? passed + (passed === 1 ? ' stage' : ' stages') + ' passed on unseen music'
    : exam.current.count
      ? exam.current.count + ' of 4 papers passed'
      : 'Check your skills on unseen music';

  const plans = skillPlans(s.settings, s.sessions, now);
  const profile = skillProfile(s.settings, plans, active.number, now);
  const { technique } = plans;
  const moves = movementPlan(s.settings.technique?.movement, now);
  const readings = artPlan(s.settings.musicality?.artistry, now);
  const live = livePlan(
    s.settings.live,
    livePiece(s.settings.live, undefined, s.settings.songGoal),
    now
  );
  const ensemble = ensemblePlan(s.settings.ensemble, now);
  const concert = readiness(
    s.settings,
    s.sessions,
    livePiece(s.settings.live, s.settings.concert?.pinned, s.settings.songGoal),
    now
  );
  const expression = expressionPlan(s.settings.musicality?.expression, now);
  const diploma = diplomaPlan(s.settings, s.sessions, now);
  const skills = [
    ...profile.map(
      (p) =>
        [
          subjects[p.key].title,
          skillUrl(p.key),
          subjects[p.key].icon,
          p.verified.length,
          p.all.length,
          p.rest ? 'Rest today' : p.practice.title,
        ] as const
    ),
    [
      'Movement coach',
      '#/technique?movement',
      'piano',
      moves.count,
      moves.progress.length,
      technique.pause ? 'Rest today' : moves.next.topic.title,
    ],
    [
      'Concert artistry',
      '#/musicality?artistry',
      'waveform',
      readings.count,
      readings.progress.length,
      readings.next.topic.title,
    ],
    [
      'Diploma studio',
      '#/diploma',
      'song',
      diploma.count + Number(diploma.finished),
      diploma.pieces.length + 1,
      diploma.next?.work.name ?? 'Final recital',
    ],
    [
      'Expressive mastery',
      '#/musicality?expression',
      'waveform',
      expression.count,
      expression.total,
      expression.title,
    ],
    [
      'Ensemble playing',
      '#/ensemble',
      'song',
      ensemble.count,
      ensemble.total,
      ensemble.next?.title ??
        (ensemble.finished === 3 ? 'Revisit a work' : 'Return another day'),
    ],
    ['Live performance', '#/live', 'waveform', live.count, live.total, live.title],
    [
      'Concert readiness',
      '#/concert',
      'check',
      concert.count,
      concert.gates.length,
      concert.title,
    ],
  ] as const;
  return (
    <section className="reading roadmap">
      <div className="read-top">
        <span>Your progress · This device</span>
        <a href="#/journey" className="text-link">
          Journey <Icon name="arrow" />
        </a>
      </div>
      <h1>Your piano roadmap</h1>
      <div className="read-route">
        <div>
          <small>
            {path.finished
              ? 'Selected stages complete'
              : stageNumber(active.number) + ' · ' + active.stage.level}
          </small>
          <h2>{active.stage.title}</h2>
          <p>{active.stage.goal}</p>
          <p>
            {active.cleared} / {active.total} steps · {active.title}
          </p>
        </div>
        <a className="action primary" href={path.finished ? '#/diploma' : active.url}>
          {path.finished ? 'Diploma studio' : 'Continue'} <Icon name="arrow" />
        </a>
      </div>
      <ProgrammeLink index={active.number} now={now} />
      <SkillsLink stage={active} exam={exam.stages[active.number]!} now={now} />
      <details className="road-stages">
        <summary>
          <Icon name="journey" />
          All {path.stages.length} stages · {path.stages.filter((p) => p.done).length}{' '}
          complete <Icon name="next" />
        </summary>
        {path.stages.map((step) => (
          <a
            className="read-choice"
            key={step.stage.id}
            href={stageUrl(step.stage)}
            aria-current={active === step && !path.finished ? 'step' : undefined}
          >
            <span>{step.number + 1}</span>
            <div>
              {step.stage.title} · {step.stage.level}
              <small>{step.stage.goal}</small>
            </div>
            <small>
              {step.cleared} / {step.total}
            </small>
          </a>
        ))}
      </details>
      <div className="road-next">
        <a className="road-piece" href="#/planner">
          <Icon name="clock" />
          <span>
            Your plan
            <small>This week, this month and the year ahead</small>
          </span>
          <Icon name="arrow" size={16} />
        </a>
        <a className="road-piece" href="#/exam">
          <Icon name="check" />
          <span>
            Stage exams
            <small>{examText}</small>
          </span>
          <Icon name="arrow" size={16} />
        </a>
      </div>
      <Why plan={plan} />
      <h2>Alongside your path</h2>
      <p>
        Next in your daily session ·{' '}
        {plan.rehearsal
          ? plan.rehearsal.kind === 'memory'
            ? 'From memory'
            : 'Practice loop'
          : plan.tune
            ? 'Piece'
            : tracks[focus.track].name}{' '}
        ·{' '}
        {plan.tune?.title ??
          (plan.adaptation?.apply ? plan.adaptation.work : focus.title)}
      </p>
      <div className="road-skills">
        {skills.map(([title, url, icon, count, total, next]) => (
          <a key={url} href={url}>
            <span>
              <Icon name={icon} /> {title}{' '}
              <small>
                {count} / {total}
              </small>
            </span>
            <progress max={total} value={count} aria-label={title} />
            {count === total && url !== '#/concert' ? 'Course complete · Revisit' : next}
          </a>
        ))}
      </div>
      <a className="road-piece" href={barUrl(bar)}>
        <Icon name="sparkle" />
        <span>
          Apply your skills in {piece(bar.song).title}
          <small>
            {bar.full
              ? bar.compact
                ? '61-key score'
                : 'As written'
              : '8-bar arrangement'}{' '}
            ·{' '}
            {explored
              ? explored + (explored === 1 ? ' bar explored' : ' bars explored')
              : 'Pick one skill at a time'}
          </small>
        </span>
        <span>
          Bar {bar.bar} <Icon name="arrow" size={16} />
        </span>
      </a>
      <div className="read-buttons">
        <a className="action" href="#/performance">
          <Icon name="piano" size={16} /> Performance studio
        </a>
        <a className="action" href="#/portfolio">
          <Icon name="waveform" size={16} /> Performance portfolio
        </a>
        <a className="action" href="#/exam?review">
          <Icon name="ear" size={16} /> Ask a teacher
        </a>
        <a className="action" href="#/songs">
          {songIds.length} songs
        </a>
        <a className="action" href="#/improv?lessons">
          All improvisation goals
        </a>
      </div>
      <details className="read-tools">
        <summary>How progress works</summary>
        <p>
          The path counts studies, tunes and pieces. Stage mastery also needs a
          performance programme on two different days. Skipping a stage leaves it open.
          Technique counts independent MIDI checks you marked comfortable. Movement and
          artistry count positive personal or human reviews. Musicality counts independent
          listening and editing checks. Piano feedback stays separate. Reading and ear
          training count independent checks on fresh examples. Theory counts ideas you
          applied independently. Exam papers count on their own and never tick a step
          here. Improvisation counts goals you heard in your own playing and chose to
          keep. Exploring a bar on MIDI counts once per bar in the selected edition. You
          can try all four skills there without changing course results.
        </p>
        <p>
          After Level 10, Diploma counts nine works and one recital. Its live reviews
          include tone, touch and continuity. These are practice milestones, with no
          formal qualification.
        </p>
      </details>
    </section>
  );
}
