import { planDay, handsOff } from './schedule.ts';
import { afterDays } from '../mastery/progression.ts';
import { findWork, workUrl } from '../recital/programmes.ts';
import { workPlan } from '../recital/plan.ts';
import { stagePieceUrl, stageProgress } from '../curriculum/stagePiece.ts';
import { pieceUrl } from '../lesson/pieces/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { useProgressStore } from '../store/index.ts';
import { outcomeText, tracks } from './coach.ts';
import { barUrl } from '../song/skills/progress.ts';
import { piece } from '../song/catalog.ts';
import Icon from '../Icon.tsx';
import { skills } from '../first/profile.ts';
import TakePlayer from './TakePlayer.tsx';
import type { DailyFlow } from './flow.ts';

export default function Recap({ flow }: { flow: DailyFlow }) {
  const { first, latest, preview, focus } = flow;
  const s = useProgressStore();
  const now = usePracticeTime();
  const at = Math.max(now, s.sessions.at(-1)?.studies?.at(-1)?.ts ?? 0);
  const next = preview
    ? undefined
    : planDay({
        settings: s.settings,
        reps: s.recentReps,
        rows: s.sessions,
        now: afterDays(at, 1),
      });
  const after =
    flow.work.technique?.rest || handsOff(s.settings, s.sessions, at) ? 0 : flow.after;
  const pair = first && latest;
  const { lesson, tune, outcome, variation, read, insight, applied } = flow.work;
  const hasWork = !!(
    first ||
    latest ||
    flow.phrases ||
    outcome ||
    applied ||
    flow.work.technique ||
    flow.work.musicality
  );
  const work = !preview && !tune?.diploma && findWork(tune?.id);
  const concert =
    work &&
    (work.id === 'first-snow' || workPlan(work, s.settings, s.sessions, at).learned);
  const stage =
    tune?.stagePiece && !preview
      ? stageProgress(tune.stagePiece, s.sessions, at)
      : undefined;
  const perform = concert && (stage ? stage.passed : true);
  return (
    <section className="daily-recap">
      <div className="date-line">
        <Icon name="moon" />{' '}
        {preview ? 'Preview complete' : (flow.etude?.title ?? skills[focus])}
      </div>
      <h1>
        {after
          ? 'Ready for your pieces'
          : pair
            ? 'Hear what changed'
            : hasWork
              ? 'A good place to pause'
              : 'Until next time'}
      </h1>
      <p>{flow.summary}</p>
      {(first || latest || variation) && (
        <TakePlayer
          first={first}
          latest={latest}
          example={
            variation
              ? { label: 'Hear your variation', notes: variation.notes }
              : undefined
          }
        />
      )}
      {!after && hasWork && (
        <div className="daily-next">
          <Icon name="sparkle" />
          <span>
            <strong>{next?.free ? 'If you play tomorrow' : 'Next time'}</strong>{' '}
            {next?.lead
              ? next.title
              : next?.coach.study
                ? next.coach.study.lesson.title +
                  ' · ' +
                  next.coach.study.lesson.studies[next.coach.study.index]!.title
                : next?.coach.tune
                  ? next.coach.tune.title + ' · ' + next.coach.tune.reason
                  : flow.nextTip}
          </span>
        </div>
      )}
      <div className="daily-actions">
        {after > 0 && (
          <a className="primary action" href={'#/piece?minutes=' + after}>
            Your pieces · {after} min <Icon name="arrow" />
          </a>
        )}
        <a className={(after ? '' : 'primary ') + 'action'} href="#/">
          Finish for today <Icon name="check" />
        </a>
        {!preview && (
          <a className="text-link" href="#/journey?history">
            Practice history <Icon name="arrow" size={15} />
          </a>
        )}
      </div>
      {(flow.work.musicality ||
        flow.work.technique ||
        outcome ||
        applied ||
        read ||
        insight ||
        (!preview && (first || latest))) && (
        <details className="daily-details">
          <summary>What I worked on</summary>
          <div>
            {flow.work.musicality && (
              <a
                className="coach-evidence text-link"
                href={'#/musicality?lesson=' + flow.work.musicality.id}
              >
                <Icon name="waveform" />
                Musicality · {flow.work.musicality.title}
                <Icon name="arrow" size={15} />
              </a>
            )}
            {flow.work.technique && (
              <a
                className="coach-evidence text-link"
                href={'#/technique?lesson=' + encodeURIComponent(flow.work.technique.id)}
              >
                <Icon name="piano" />
                Technique · {flow.work.technique.title}
                <Icon name="arrow" size={15} />
              </a>
            )}
            {tune && outcome && (
              <a
                className="coach-evidence text-link"
                href={
                  perform && work
                    ? workUrl(work)
                    : tune.stagePiece
                      ? stagePieceUrl(tune.stagePiece)
                      : tune.section
                        ? pieceUrl(tune.id, undefined, tune.diploma)
                        : '#/tunes?tune=' + tune.id
                }
              >
                <Icon name="song" />
                {tune.title} ·{' '}
                {perform
                  ? 'Prepare my performance'
                  : stage
                    ? stage.passed
                      ? 'Piece passed'
                      : stage.count
                        ? 'One clean take'
                        : outcomeText[outcome]
                    : outcome === 'pass'
                      ? tune.section
                        ? 'A clean take'
                        : 'Tune passed'
                      : outcomeText[outcome]}
                <Icon name="arrow" size={15} />
              </a>
            )}
            {lesson && outcome && (
              <div className="coach-evidence">
                <Icon name={tracks[lesson.track].icon} />
                {tracks[lesson.track].name} · {lesson.title} · {outcomeText[outcome]}
              </div>
            )}
            {applied && (
              <a className="coach-evidence text-link" href={barUrl(applied.point)}>
                <Icon name="song" />
                {piece(applied.point.song).title} · Bar {applied.point.bar} ·{' '}
                {applied.tracks.map((t) => tracks[t].name).join(' + ')}
                <Icon name="arrow" size={14} />
              </a>
            )}
            {(insight || read) && (
              <small>
                {[
                  read ? 'Played with the staff' : '',
                  insight === 'first'
                    ? 'Spotted the pattern'
                    : insight
                      ? 'Explored the pattern'
                      : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            )}
            {!preview &&
              (first || latest || flow.work.technique || flow.work.musicality) && (
                <a className="text-link saved-link" href="#/portfolio">
                  Hear your progress in your portfolio <Icon name="arrow" size={15} />
                </a>
              )}
          </div>
        </details>
      )}
      {preview && (
        <small>On-screen preview · Nothing added to your practice history</small>
      )}
    </section>
  );
}
