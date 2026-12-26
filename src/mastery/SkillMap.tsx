import type { Checkpoint, Progression } from './progression.ts';
import { StageFinish } from './Checkpoint.tsx';
import { programmeUrl } from '../recital/programmes.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { type Course } from '../curriculum/entry.ts';
import type { StageProgress } from '../curriculum/progress.ts';
import { useProgressStore } from '../store/index.ts';
import { daysBetween } from '../store/weeks.ts';
import type { Standing } from '../exam/plan.ts';
import Icon from '../Icon.tsx';
import Transfer from './Transfer.tsx';
import {
  suggestedCheck,
  stepUrl,
  skillNeed,
  skillUrl,
  subjects,
  type SkillPlans,
  stageSteps,
  type SkillProfile,
} from './skills.ts';
import { PickLevel, SkillCheck } from './Placement.tsx';
import './skills.css';
import { lazy, Suspense } from 'react';
import { proofTask } from './progression.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import { passes, retainDays, marksText } from './proof.ts';
const ProofCheck = lazy(() => import('./ProofCheck.tsx'));
const date = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function Progress({ skill, stage }: { skill: SkillProfile; stage: number }) {
  const { proof: p } = skill;
  const task = proofTask(skill, syllabus[stage]!.id);
  const steps = [
    ['Learned', p.learned],
    ['Retained', p.retained?.ts],
    ['Applied', p.verified ? p.transferred?.ts : undefined],
  ] as const;
  return (
    <section className="fit-hero proof-progress">
      <span className="date-line">
        Stage {stage + 1} · {p.status}
      </span>
      <ol aria-label="Your evidence">
        {steps.map(([name, ts]) => (
          <li key={name} data-done={!!ts}>
            <strong>
              {ts && <Icon name="check" size={15} />}
              {name}
            </strong>
            <small>
              {ts
                ? date.format(ts)
                : name === 'Learned'
                  ? skill.done + ' / ' + skill.band.length + ' goals'
                  : name === 'Retained'
                    ? 'After a week'
                    : 'New music'}
            </small>
          </li>
        ))}
      </ol>
      {skill.rest ? (
        <p>Rest your hands today.</p>
      ) : !skill.met ? (
        <>
          <h2>{skill.practice.title}</h2>
          <p>{skill.reason}</p>
          <small>{skill.practice.evidence}</small>
          <a className="action primary" href={skill.url}>
            Practise this <Icon name="arrow" size={16} />
          </a>
        </>
      ) : (
        <>
          <h2>
            {p.ready
              ? p.phase === 'retain'
                ? 'What stayed with you?'
                : 'Try unfamiliar music'
              : p.verified
                ? 'You’ve shown it on new music'
                : 'Give it time to settle'}
          </h2>
          {p.retry && (
            <p>
              {p.last && !passes(p.last.proof)
                ? p.last.proof.cue
                : 'A later check found a gap. Revisit this skill on a fresh page.'}
            </p>
          )}
          <p>
            {p.ready
              ? task.cue
              : p.due &&
                (p.verified
                  ? 'Refresh from '
                  : p.retained
                    ? 'New music from '
                    : 'Recall from ') +
                  date.format(p.due) +
                  '. Your lessons stay open.'}
          </p>
          <div className="fit-actions">
            {p.ready && (
              <a className="action primary" href={task.href}>
                Open check <Icon name="arrow" size={16} />
              </a>
            )}
            <a
              className="text-link"
              href={p.ready || p.retry ? skill.reviewUrl : '#/daily'}
            >
              {p.ready || p.retry ? 'Practise this skill' : 'Continue daily practice'}
            </a>
          </div>
        </>
      )}
      <details>
        <summary>
          What counts? {p.attempts.length > 0 && '· ' + p.attempts.length + ' saved'}
        </summary>
        <p>
          Finish the goals, return after {retainDays} days, then use this skill on
          unfamiliar music on a different day. One MIDI take, without guides. A new check
          after 30 days keeps the evidence current.
        </p>
        <p>
          These short samples cover this stage. They don’t certify every piece or playing
          quality. Interpretation and improvisation also need a listener. A technique
          check includes your own report of comfort.
        </p>
        {p.attempts.toReversed().map((a) => (
          <details key={a.ts}>
            <summary>
              {date.format(a.ts)} ·{' '}
              {a.proof.page.phase === 'retain' ? 'Recall' : 'New music'} ·{' '}
              {a.result === 'pass' && passes(a.proof) ? 'Passed' : 'Revisit'}
            </summary>
            <strong>{a.proof.title}</strong>
            <p>{a.proof.cue}</p>
            <small>
              {marksText(a.proof)} · MIDI
              {a.proof.witness ? ' + ' + a.proof.witness : ''}
            </small>
            {a.proof.note && <p>“{a.proof.note}”</p>}
            <TakePlayer
              first={a.proof.take}
              firstLabel={{ title: 'Your check' }}
              example={a.proof.example}
            />
          </details>
        ))}
      </details>
    </section>
  );
}

export function SkillsLink({ check: proof }: { check: Checkpoint }) {
  const { stage } = proof;
  return (
    <a className="fit-link" href={'#/roadmap?skills&stage=' + stage.stage.id}>
      <Icon name={proof.complete ? 'check' : 'journey'} size={20} />
      <span>
        <strong>
          {proof.complete ? 'Stage mastery demonstrated' : 'Check your skills'}
        </strong>
        <small>
          {proof.met} learned · {proof.verified} of 6 applied ·{' '}
          {proof.checked ? 'Unseen exams passed' : 'Unseen exams open'}
        </small>
      </span>
      <Icon name="arrow" size={17} />
    </a>
  );
}

function SkillRow({ skill, stage }: { skill: SkillProfile; stage: number }) {
  const subject = subjects[skill.key];
  return (
    <a className="fit-row" href={skillUrl(skill.key, stage)}>
      <span className="fit-symbol">
        <Icon name={subject.icon} size={20} />
      </span>
      <span className="fit-info">
        <strong>{subject.title}</strong>
        <small>
          {skill.met && !skill.rest
            ? skill.proof.ready
              ? proofTask(skill, syllabus[stage]!.id).label
              : skill.proof.due && 'Next check · ' + date.format(skill.proof.due)
            : skill.rest
              ? 'Rest today'
              : (skill.started ? 'Working at ' : 'Start at ') +
                'stage ' +
                (skill.workingStage + 1) +
                ' · ' +
                (skill.workingStage === skill.practiceStage ? '' : 'Review · ') +
                skill.practice.title}
        </small>
      </span>
      <span
        className="fit-state"
        data-state={skill.met && !skill.rest ? skill.proof.status : skill.status}
      >
        {skill.met && !skill.rest ? skill.proof.status : skill.status}
        {skill.started && !skill.met && (
          <small>
            {skill.done} / {skill.band.length} stage goals
          </small>
        )}
      </span>
      <Icon name="next" size={16} />
    </a>
  );
}

function Detail({
  skill,
  stage,
  now,
  saved,
  exam,
}: {
  skill: SkillProfile;
  stage: number;
  now: number;
  saved: boolean;
  exam: Standing;
}) {
  const { key, all } = skill;
  const { settings } = useProgressStore();
  const subject = subjects[key];
  const last = all.filter((p) => p.latest).sort((a, b) => b.latest!.ts - a.latest!.ts)[0];
  const days = last?.latest && daysBetween(last.latest.ts, now);
  const recently = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days + ' days ago';
  const paper = exam.status.find((p) => p.paper === key);
  const examKey =
    key === 'reading' || key === 'ear' || key === 'technique' ? key : undefined;
  return (
    <div className="fit-panel">
      <div className="fit-top">
        <a className="text-link" href={'#/roadmap?skills&stage=' + syllabus[stage]!.id}>
          <Icon name="previous" size={16} /> All skills
        </a>
        <small>On this device</small>
      </div>
      <h1>{subject.title}</h1>
      {saved && (
        <p role="status">
          Starting point saved. Your other skills and piano path are unchanged.
        </p>
      )}
      <Progress skill={skill} stage={stage} />
      {skill.proven >= 0 && (
        <p className="fit-proof">
          Highest stage with all {subject.title.toLowerCase()} goals met ·{' '}
          <strong>{skill.proven + 1}</strong>
        </p>
      )}
      {last && (
        <p className="fit-latest">
          <strong>
            {recently} · {last.title}
          </strong>
          <br />
          {last.evidence} ·{' '}
          {
            {
              independent: 'Independent check',
              retry: 'Try again',
              practice: 'Practice turn',
              kept: 'Idea kept',
              listening: 'Listening check',
            }[last.latest!.result]
          }
        </p>
      )}
      <details
        className="fit-fold"
        open={!skill.started && !skill.placement && !skill.rest}
      >
        <summary>
          Check or change my level <small>Start · Stage {skill.entryStage + 1}</small>
        </summary>
        <PickLevel
          course={key}
          all={all}
          initial={suggestedCheck(settings, skill)}
          custom={!!skill.placement}
        />
      </details>
      {skill.started && <Transfer skill={skill} stage={stage} now={now} />}
      <section className="fit-steps">
        <h2>Stage {stage + 1} goals</h2>
        <p>{subject.proof}</p>
        {skill.band.map((p) => (
          <a className="fit-step" key={p.id} href={stepUrl(key, p)}>
            <Icon name={p.met ? 'check' : 'piano'} size={17} />
            <span>
              {p.title}
              <small>{p.evidence}</small>
            </span>
            <Icon name="arrow" size={16} />
          </a>
        ))}
        {paper?.last && (
          <p className="fit-latest">
            <strong>
              Last stage check · {paper.last.result === 'pass' ? 'Passed' : 'Revisit'}
            </strong>
            <br />
            {paper.last.exam.title} · {Math.round(paper.last.exam.accuracy * 100)}%
            accurate
            {paper.last.exam.pulse !== undefined &&
              ' · ' + Math.round(paper.last.exam.pulse * 100) + '% on time'}
            {paper.last.result === 'retry' && (
              <>
                <br />
                {paper.last.exam.cue}
              </>
            )}
          </p>
        )}
        {examKey && (
          <a
            className="text-link"
            href={'#/exam?stage=' + syllabus[stage]!.id + '&paper=' + examKey}
          >
            {paper?.repair && !paper.repair.ready
              ? 'Practise for this paper'
              : paper?.open
                ? 'Check on unfamiliar material'
                : 'Review this paper'}{' '}
            <Icon name="arrow" size={16} />
          </a>
        )}
      </section>
      <details className="fit-fold">
        <summary>
          All stages{' '}
          <small>
            {skill.verified.length} of {all.length} goals met
          </small>
        </summary>
        {syllabus.map((s, i) => {
          const slice = stageSteps(key, all, i);
          return (
            <a key={s.id} className="fit-step" href={skillUrl(key, i)}>
              <span>
                {i + 1} · {s.title}
                <small>{slice[0]!.title}</small>
              </span>
              {slice.filter((p) => p.met).length} / {slice.length}
              <Icon name="next" size={15} />
            </a>
          );
        })}
      </details>
    </div>
  );
}

export default function SkillMap({
  stage,
  route,
  plans,
  now,
  course,
  query,
}: {
  stage: StageProgress;
  route: Progression;
  plans: SkillPlans;
  now: number;
  course?: Course;
  query: URLSearchParams;
}) {
  const { settings } = useProgressStore();
  const mastery = route.at(stage);
  const { profile, exam, programme: performance } = mastery;
  const lead = skillNeed(plans, settings, stage.number, now).first;
  const focus =
    profile.find((p) => p.key === lead?.key) ??
    profile.find((p) => p.started && !p.met && !p.rest) ??
    profile.find((p) => !p.met && !p.rest);
  const skill = profile.find((p) => p.key === course);
  if (skill && query.has('proof'))
    return (
      <Suspense fallback={<p role="status">Opening your check…</p>}>
        <ProofCheck key={skill.key + stage.number} skill={skill} stage={stage.number} />
      </Suspense>
    );
  if (skill && query.has('check'))
    return <SkillCheck course={skill.key} index={stage.number} />;
  if (
    skill &&
    query.has('apply') &&
    skill.started &&
    !skill.rest &&
    skill.key !== 'technique' &&
    skill.key !== 'musicality'
  )
    return <Transfer skill={skill} stage={stage.number} now={now} play />;
  if (skill)
    return (
      <Detail
        skill={skill}
        exam={exam}
        stage={stage.number}
        now={now}
        saved={query.has('saved')}
      />
    );
  return (
    <section className="fit-panel">
      <div className="fit-top">
        <a className="text-link" href="#/roadmap">
          <Icon name="previous" size={16} /> Piano roadmap
        </a>
        <select
          aria-label="Stage goals"
          value={stage.stage.id}
          onChange={(e) => {
            window.location.hash = '/roadmap?skills&stage=' + e.currentTarget.value;
          }}
        >
          {syllabus.map((s, i) => (
            <option key={s.id} value={s.id}>
              {i + 1} · {s.title}
            </option>
          ))}
        </select>
      </div>
      <h1>Your skills</h1>
      {stage.done ? (
        <StageFinish check={mastery} route={route} now={now} />
      ) : (
        focus && (
          <section className="fit-hero">
            <span className="date-line">
              {focus.started ? 'One thing to practise' : 'A place to start'} ·{' '}
              {subjects[focus.key].title}
            </span>
            <h2>{focus.practice.title}</h2>
            <p>
              {lead?.reason ? lead.reason + ' ' : ''}
              {focus.reason}
            </p>
            <div className="fit-actions">
              <a className="action primary" href={focus.url}>
                Practise this <Icon name="arrow" size={16} />
              </a>
              <a className="text-link" href={skillUrl(focus.key, stage.number)}>
                Check my level
              </a>
            </div>
          </section>
        )
      )}
      <div className="fit-list">
        {profile.map((skill) => (
          <SkillRow key={skill.key} skill={skill} stage={stage.number} />
        ))}
      </div>
      {!stage.done && (
        <section className="fit-steps">
          <h2>Stage {stage.number + 1} mastery</h2>
          <p>
            Each goal counts separately. Keep learning while preparing your whole pieces.
          </p>
          <a className="fit-step" href={'#/path?stage=' + stage.stage.id}>
            <span>Path &amp; repertoire</span>
            {stage.cleared} / {stage.total}
            <Icon name="arrow" size={16} />
          </a>
          <a className="fit-step" href={programmeUrl(stage.number)}>
            <span>Complete performances</span>
            {performance.count} / {performance.pieces.length}
            <Icon name="arrow" size={16} />
          </a>
          <div className="fit-step">
            <span>Learned · Retained · Applied</span>
            {mastery.met} · {profile.filter((s) => s.proof.retained).length} ·{' '}
            {mastery.verified} of {profile.length}
          </div>
          <a className="fit-step" href={'#/exam?stage=' + stage.stage.id}>
            <span>Unfamiliar music</span>
            {mastery.checked ? 'Passed' : mastery.paperCount + ' / 4'}
            <Icon name="arrow" size={16} />
          </a>
        </section>
      )}
    </section>
  );
}
