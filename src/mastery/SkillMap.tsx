import { programmePlan } from '../recital/plan.ts';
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
  lessonUrl,
  skillNeed,
  skillUrl,
  subjects,
  skillProfile,
  skillPlans,
  stageMastery,
  stageSteps,
  type SkillProfile,
} from './skills.ts';
import { PickLevel, SkillCheck } from './Placement.tsx';
import './skills.css';

export function SkillsLink({
  stage,
  exam,
  now,
}: {
  stage: StageProgress;
  exam: Standing;
  now: number;
}) {
  const { settings, sessions } = useProgressStore();
  const profile = skillProfile(
    settings,
    skillPlans(settings, sessions, now),
    stage.number,
    now
  );
  const proof = stageMastery(
    stage,
    profile,
    exam,
    programmePlan(stage.number, settings, sessions, now).done
  );
  return (
    <a className="fit-link" href={'#/roadmap?skills&stage=' + stage.stage.id}>
      <Icon name={proof.complete ? 'check' : 'journey'} size={20} />
      <span>
        <strong>
          {proof.complete ? 'Stage mastery demonstrated' : 'Check your skills'}
        </strong>
        <small>
          {proof.met} of 6 stage goals met ·{' '}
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
          {skill.rest
            ? 'Rest today'
            : (skill.started ? 'Working at ' : 'Start at ') +
              'stage ' +
              (skill.workingStage + 1) +
              ' · ' +
              (skill.workingStage === skill.practiceStage ? '' : 'Review · ') +
              skill.practice.title}
        </small>
      </span>
      <span className="fit-state" data-state={skill.status}>
        {skill.status}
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
  const { key, practice, all } = skill;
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
      <section className="fit-hero">
        <span className="date-line">
          {skill.status} · Stage {skill.practiceStage + 1} · Lesson {practice.index + 1}{' '}
          of {all.length}
        </span>
        <h2>{practice.title}</h2>
        <p>{skill.reason}</p>
        <small>{practice.evidence}</small>
        {!skill.rest && (
          <a className="action primary" href={skill.url}>
            Practise this <Icon name="arrow" size={16} />
          </a>
        )}
      </section>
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
          <a
            className="fit-step"
            key={p.id}
            href={
              lessonUrl(key, p.id) +
              (key === 'musicality' && p.done && !p.met
                ? '&piano'
                : key === 'improv' && p.done && !p.met
                  ? '&unlit'
                  : '')
            }
          >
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
            {paper?.last?.result === 'retry'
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
  exam,
  now,
  course,
  query,
}: {
  stage: StageProgress;
  exam: Standing;
  now: number;
  course?: Course;
  query: URLSearchParams;
}) {
  const { settings, sessions } = useProgressStore();
  const plans = skillPlans(settings, sessions, now);
  const profile = skillProfile(settings, plans, stage.number, now);
  const performance = programmePlan(stage.number, settings, sessions, now);
  const mastery = stageMastery(stage, profile, exam, performance.done);
  const lead = skillNeed(plans, settings, stage.number, now).first;
  const focus =
    profile.find((p) => p.key === lead?.key) ??
    profile.find((p) => p.started && !p.met && !p.rest) ??
    profile.find((p) => !p.met && !p.rest);
  const skill = profile.find((p) => p.key === course);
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
      {focus && (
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
      )}
      <div className="fit-list">
        {profile.map((skill) => (
          <SkillRow key={skill.key} skill={skill} stage={stage.number} />
        ))}
      </div>
      <section className="fit-steps">
        <h2>
          {mastery.complete
            ? 'Stage mastery demonstrated'
            : 'Stage ' + (stage.number + 1) + ' mastery'}
        </h2>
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
          <span>Skill goals</span>
          {mastery.met} / {profile.length}
        </div>
        <a className="fit-step" href={'#/exam?stage=' + stage.stage.id}>
          <span>Unfamiliar music</span>
          {mastery.checked ? 'Passed' : exam.count + ' / 4'}
          <Icon name="arrow" size={16} />
        </a>
      </section>
    </section>
  );
}
