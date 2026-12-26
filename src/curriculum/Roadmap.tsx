import { progression } from '../mastery/progression.ts';
import { nextCue } from './sequence.ts';
import { StageFinish } from '../mastery/Checkpoint.tsx';
import ProgrammeLink from '../recital/Link.tsx';
import { plan as artistryPlan } from '../artistry/plan.ts';
import {
  plan as independencePlan,
  phases,
  studio as independenceUrl,
} from '../independence/plan.ts';
import { plan as musicianshipPlan } from '../musicianship/plan.ts';
import { professionalPlan, professionalUrl } from '../musicianship/professional.ts';
import { readiness } from '../concert/plan.ts';
import { progress as livePlan, selected as livePiece } from '../live/plan.ts';
import { journey as ensemblePlan } from '../ensemble/plan.ts';
import { planFor as expressionPlan } from '../expression/plan.ts';
import { diplomaPlan } from '../diploma/plan.ts';
import { courseOf, skillPlans, skillUrl, subjects } from '../mastery/skills.ts';
import SkillMap, { SkillsLink } from '../mastery/SkillMap.tsx';
import Why from '../mastery/Why.tsx';
import { planDay } from '../daily/schedule.ts';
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
  const plans = skillPlans(s.settings, s.sessions, now);
  const exam = examPlan(s.sessions, now, path.active.number, path.start);
  const route = progression(s.settings, s.sessions, now, path, plans, exam);
  const active = route.focus;
  const check = route.at(active);
  const selected = path.stages.find((p) => p.stage.id === query.get('stage')) ?? active;
  const course = courseOf(query.get('skill'));
  if (course || query.has('skills'))
    return (
      <SkillMap
        stage={selected}
        route={route}
        plans={plans}
        now={now}
        query={query}
        course={course}
      />
    );
  const day = planDay({
    settings: s.settings,
    reps: s.recentReps,
    rows: s.sessions,
    now,
  });
  const plan = day.coach;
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

  const profile = check.profile;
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
  const artistry = artistryPlan(s.settings.independent, now);
  const independence = independencePlan(s.settings.independence, now);
  const musicianship = musicianshipPlan(s.settings.musicianship, now);
  const professional = professionalPlan(s.settings.musicianship, now);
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
      'Advanced musicianship',
      '#/musicianship',
      'ear',
      musicianship.count,
      musicianship.total,
      musicianship.title,
    ],
    [
      'Professional musicianship',
      professionalUrl,
      'ear',
      professional.count,
      professional.list.length,
      professional.title,
    ],
    [
      'Independent artistry',
      '#/artistry',
      'song',
      artistry.count,
      artistry.total,
      artistry.count === artistry.total && !artistry.current
        ? 'Open your voice journal'
        : artistry.title,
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
    [
      'Concert-level independence',
      independenceUrl,
      'song',
      independence.completed,
      phases.length,
      independence.summary,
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
      {active.done ? (
        <StageFinish check={check} route={route} now={now} />
      ) : (
        <>
          <div className="read-route">
            <div>
              <small>{stageNumber(active.number) + ' · ' + active.stage.level}</small>
              <h2>{active.stage.title}</h2>
              <p>{nextCue(path, active)}</p>
              <p>
                {active.cleared} / {active.total} steps · {active.title}
              </p>
            </div>
            <a className="action primary" href={active.url}>
              Continue <Icon name="arrow" />
            </a>
          </div>
          <ProgrammeLink programme={check.programme} />
          <SkillsLink check={check} />
        </>
      )}
      <details className="road-stages">
        <summary>
          <Icon name="journey" />
          All {path.stages.length} stages ·{' '}
          {path.stages.filter((p) => p.done && route.at(p).complete).length} mastered{' '}
          <Icon name="next" />
        </summary>
        {path.stages.map((step) => (
          <a
            className="read-choice"
            key={step.stage.id}
            href={stageUrl(step.stage)}
            aria-current={active === step && !route.ready ? 'step' : undefined}
          >
            <span>{step.number + 1}</span>
            <div>
              {step.stage.title} · {step.stage.level}
              <small>{step.stage.goal}</small>
            </div>
            <small>
              {step.done
                ? route.at(step).complete
                  ? 'Mastered'
                  : 'Lessons done'
                : step.cleared + ' / ' + step.total}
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
      {day.mode === 'timed' && <Why plan={plan} />}
      <h2>Alongside your path</h2>
      <p>
        <a className="text-link" href="#/daily">
          Daily coach · {day.title} <Icon name="arrow" size={16} />
        </a>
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
            {count === total && url !== '#/concert' && url !== independenceUrl
              ? 'Course complete · Revisit'
              : next}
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
          The path counts studies, tunes and pieces. Stage mastery also needs all six
          skills, four unseen papers and a performance programme on different days.
          Skipping a stage leaves it open. Technique counts independent MIDI checks you
          marked comfortable. Movement and artistry count positive personal or human
          reviews. Musicality counts independent listening and editing checks. Piano
          feedback stays separate. Reading and ear training count independent checks on
          fresh examples. Theory counts ideas you applied independently. Exam papers count
          on their own and never tick a step here. Improvisation counts goals you heard in
          your own playing and chose to keep. Exploring a bar on MIDI counts once per bar
          in the selected edition. You can try all four skills there without changing
          course results.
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
