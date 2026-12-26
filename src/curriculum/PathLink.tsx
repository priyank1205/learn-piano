import { diplomaPlan } from '../diploma/plan.ts';
import { progression } from '../mastery/progression.ts';
import { skillPlans } from '../mastery/skills.ts';
import { bookPlan } from '../book/progress.ts';
import { tunes } from '../book/tunes.ts';
import Icon from '../Icon.tsx';
import { taught } from '../lesson/pieces/index.ts';
import { nextStep, setPlan } from '../lesson/progress.ts';
import { useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { journey, stageNumber } from './progress.ts';

export default function PathLink() {
  const s = useProgressStore();
  const now = usePracticeTime();
  const plans = skillPlans(s.settings, s.sessions, now);
  const route = progression(
    s.settings,
    s.sessions,
    now,
    journey(s.settings, s.sessions, now),
    plans
  );
  const active = route.focus;
  const diploma = diplomaPlan(s.settings, s.sessions, now);
  const book = bookPlan(s.sessions, now);
  const tune =
    active.tunes.find((t) => !t.passed) ??
    book.due[0] ??
    // Past the tunes, the hardest one left is the only fair suggestion.
    (active.number >= 5
      ? book.progress.findLast((t) => !t.passed)
      : book.progress.find((t) => !t.passed)) ??
    book.progress[0]!;
  const pieces = setPlan(s.sessions, now);
  const set =
    pieces.findLast((p) => p.attempts.length && !p.passed) ??
    pieces.find((p) => !p.passed) ??
    pieces[0]!;
  const { reading, theory, improv, musicality: music, technique, ear } = plans;
  return (
    <div className="curriculum-links">
      <a className="curriculum-link" href="#/path">
        <Icon name="journey" size={24} />
        <span>
          <small>Learning path · {stageNumber(active.number)}</small>
          <strong>
            {active.stage.title} ·{' '}
            {route.ready
              ? 'Selected stages mastered'
              : (route.next?.task?.title ?? active.title)}
          </strong>
        </span>
        <span className="curriculum-link-meter">
          {active.cleared} / {active.total}
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link" href="#/diploma">
        <Icon name="song" size={23} />
        <span>
          <small>
            Diploma · {diploma.count} / {diploma.pieces.length} works
          </small>
          <strong>
            {diploma.finished
              ? 'Revisit your recital'
              : (diploma.next?.work.name ?? 'Final recital')}
          </strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link" href="#/tunes">
        <Icon name="song" size={23} />
        <span>
          <small>
            Tune book · {book.passed} / {tunes.length}
          </small>
          <strong>{tune.tune.title}</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link" href="#/piece">
        <Icon name="piano" size={23} />
        <span>
          <small>
            Set pieces · {pieces.filter((p) => p.passed).length} / {taught.length}
          </small>
          <strong>
            {set.attempts.length ? nextStep(set) : 'From Level 4 to Level 10'}
          </strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link technique-link" href="#/technique">
        <Icon name="piano" size={23} />
        <span>
          <small>
            Technique · {technique.completed} / {technique.progress.length}
          </small>
          <strong>{technique.next.lesson.title}</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link musicality-link" href="#/musicality">
        <Icon name="waveform" size={23} />
        <span>
          <small>
            Musicality · {music.completed} / {music.progress.length}
          </small>
          <strong>{music.next.lesson.title}</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link reading-link" href="#/reading">
        <Icon name="song" size={23} />
        <span>
          <small>Sight-reading · Level {reading.next.index + 1}</small>
          <strong>{reading.next.level.title}</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link ear-link" href="#/ear">
        <Icon name="ear" size={23} />
        <span>
          <small>Ear training · Level {ear.next.index + 1}</small>
          <strong>{ear.next.lesson.title}</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link theory-link" href="#/theory">
        <Icon name="piano" size={23} />
        <span>
          <small>Music theory · Lesson {theory.next.index + 1}</small>
          <strong>{theory.next.topic.title}</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link improv-link" href="#/improv">
        <Icon name="sparkle" size={23} />
        <span>
          <small>Improvisation · Lesson {improv.next.index + 1}</small>
          <strong>{improv.next.lesson.title}</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link" href="#/performance">
        <Icon name="piano" size={23} />
        <span>
          <small>Performance studio</small>
          <strong>Practice loops, expression & memory</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link" href="#/planner">
        <Icon name="clock" size={23} />
        <span>
          <small>Your plan</small>
          <strong>Week, month & year</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link" href="#/exam">
        <Icon name="check" size={23} />
        <span>
          <small>Stage exams</small>
          <strong>Test yourself on unseen music</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
      <a className="curriculum-link roadmap-link" href="#/roadmap">
        <Icon name="progress" size={23} />
        <span>
          <small>My roadmap</small>
          <strong>All stages & skill progress</strong>
        </span>
        <Icon name="arrow" size={18} />
      </a>
    </div>
  );
}
