import { compactScore } from '../keyboard/range.ts';
import { useMemo } from 'react';
import Icon from '../Icon.tsx';
import { useProgressStore } from '../store/index.ts';
import { artwork } from '../song/catalog.ts';
import { isCourse, type CourseId } from '../song/course/plan.ts';
import { syllabus, stageUrl } from '../curriculum/syllabus.ts';
import { recordUrl, trainingUrl } from '../performance/plan.ts';
import { pageOf, useEdition } from '../lesson/score.ts';
import { arrangement } from '../reading/music.ts';
import Sheet from '../reading/Sheet.tsx';
import {
  programmePlan,
  sourceText,
  type Programme as Plan,
  type WorkPlan,
  type Aspect,
} from './plan.ts';
import { completeScore, recallScore, programmeUrl, workUrl } from './programmes.ts';
import ReviewRun, { Intention } from './Review.tsx';
import './programme.css';

const nextCue: Record<Aspect, string> = {
  flow: 'Start a bar before the slip. Join it to the next beat twice without going back.',
  ease: 'Pause here. Before returning, check the movement slowly with a teacher. Stop if it feels uncomfortable.',
  sound:
    'Sing the melody first. Add the other notes quietly and check you can still follow it.',
  shape:
    'Choose one destination in the phrase. Play towards it, then let the sound settle.',
  pedal:
    'Play the change without pedal first. Then clear the old sound as the new harmony arrives.',
};

const date = (ts: number) =>
  new Date(ts).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const size = (p: WorkPlan) =>
  p.w.bars +
  ' bars · ' +
  (isCourse(p.w.id) ? 'Full score' : p.index === 0 ? 'Right hand' : 'Short arrangement');
const sourceGoal = (p: WorkPlan) =>
  p.source === 'teacher'
    ? 'One teacher review'
    : p.source === 'listener'
      ? 'One listener or teacher review'
      : 'Self-review is enough';
function Score({ id, title }: { id: CourseId; title: string }) {
  const compact = compactScore(useProgressStore().settings);
  const score = useEdition(id, compact);
  const music = useMemo(() => {
    const page = pageOf(id, score.first, score.first + score.bars - 1, title, score);
    // The independent assignment leaves fingering and grouping to the player.
    return arrangement({
      ...page,
      marks: page.marks.map((m) => ({ ...m, fingers: undefined, hint: undefined })),
    });
  }, [score, id, title]);
  return (
    <div className="reading rc-score">
      <p>
        Independent study · {compact ? '61-key copy' : 'As written'}. Check the original
        range and markings in your edition.
      </p>
      <Sheet score={music} bar={0} whole />
    </div>
  );
}

function Overview({ plan }: { plan: Plan }) {
  const { index, pieces, next } = plan;
  const lead = next ?? pieces[0]!;
  return (
    <>
      <div className="fit-top">
        <a className="text-link" href={stageUrl(syllabus[index]!)}>
          <Icon name="previous" size={16} /> Path
        </a>
        <select
          aria-label="Performance stage"
          value={index}
          onChange={(e) =>
            (window.location.hash = programmeUrl(Number(e.currentTarget.value)))
          }
        >
          {syllabus.map((s, i) => (
            <option key={s.id} value={i}>
              {i + 1} · {s.title}
            </option>
          ))}
        </select>
      </div>
      <h1>My performances</h1>
      <section className="rc-cover" style={artwork(lead.w.id)}>
        <span className="date-line">
          Stage {index + 1} · {plan.done ? 'Programme ready' : plan.title}
        </span>
        <h2>{next ? lead.w.title : 'You’ve played the whole programme'}</h2>
        <p>
          {next?.repaired
            ? 'You connected the join twice. Try the full piece again.'
            : next?.fix?.gap
              ? nextCue[next.fix.gap]
              : next?.pending
                ? 'You’ve done enough for today. Let it settle and come back another day.'
                : plan.aim}
        </p>
        <a className="action primary" href={workUrl(lead.w)}>
          {!next
            ? 'Revisit a piece'
            : next.pending || next.rest
              ? 'See my review'
              : next.status === 'Learn the piece'
                ? 'Prepare this piece'
                : next.status}
          <Icon name="arrow" size={16} />
        </a>
      </section>
      <div className="fit-top">
        <h3>
          {plan.count} of {pieces.length} ready
        </h3>
        <div className="rc-dots" aria-hidden="true">
          {pieces.map((p) => (
            <i key={p.w.id} data-done={p.done} />
          ))}
        </div>
      </div>
      <div className="fit-list">
        {pieces.map((p, i) => (
          <a className="fit-row" key={p.w.id} href={workUrl(p.w)} data-next={next === p}>
            <span className="rc-number">
              {p.done ? <Icon name="check" size={17} /> : i + 1}
            </span>
            <span className="fit-info">
              <strong>{p.w.title}</strong>
              <small>
                {p.w.role} · {p.w.bars} bars
              </small>
            </span>
            <span className="fit-state">{p.status}</span>
            <Icon name="next" size={16} />
          </a>
        ))}
      </div>
      <details className="fit-fold">
        <summary>What counts as ready?</summary>
        <p>
          For each piece, play all{' '}
          {index < 3 ? 'the bars of this arrangement' : 'the way through'} without prompts
          on two different days. Restart two bars from memory once. {sourceGoal(lead)}.
        </p>
        <p>
          Review movement, sound and phrasing and any required pedal. A printed score is
          fine for the whole run. Lesson checks and performances count separately. Keep
          learning while you prepare.
        </p>
        {index === 8 && (
          <p>
            These are app selections for Level 10. For the final piece, plan your own
            approach and prepare it from the score before asking for feedback.
          </p>
        )}
      </details>
      {plan.done && (
        <a className="text-link" href={'#/roadmap?skills&stage=' + syllabus[index]!.id}>
          See my stage goals <Icon name="arrow" size={15} />
        </a>
      )}
    </>
  );
}
function Status({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <li data-done={done}>
      <span>{done ? <Icon name="check" size={15} /> : null}</span>
      {children}
    </li>
  );
}
function Detail({ p, plan, saved }: { p: WorkPlan; plan: Plan; saved: boolean }) {
  const { w, prep, fix, rest, done, pending, fresh, repaired } = p;
  const url = workUrl(w);
  const live = url + '&live';
  const bar = fix?.r.bar ?? w.restart;
  const extra = '&programme=' + w.id;
  const selected = compactScore(useProgressStore().settings);
  const whole = completeScore(w, selected);
  const recall = trainingUrl(recallScore(w, selected), 'memory') + extra;
  const repair =
    trainingUrl({ ...whole, from: Math.max(1, bar - 1), to: Math.min(w.bars, bar + 1) }) +
    '&bar=' +
    bar +
    extra;
  const prepare = w.independent && !p.plan;
  const first = !p.learned && !p.plan;
  const memory = !p.recalled && p.days > 0;
  const another = plan.next && plan.next.w.id !== w.id ? plan.next : undefined;
  const review = fresh ? url + '&take=' + encodeURIComponent(fresh.id) : undefined;
  const record = (compact = selected) =>
    recordUrl(completeScore(w, compact), p.days && !p.heard ? 'audience' : 'private') +
    extra;
  const finish = rest || ((pending || done) && !memory && !fix && !p.refresh && !fresh);
  const action = finish
    ? undefined
    : prepare
      ? [url + '&plan', 'Make my plan']
      : review
        ? [review, 'Review my take']
        : repaired
          ? [live, 'Play at my piano']
          : fix
            ? [repair, 'Practise bar ' + bar]
            : first
              ? [prep.url, 'Learn the piece']
              : memory
                ? [recall, 'Try from memory']
                : w.independent && !p.days
                  ? [prep.url, 'Study my score']
                  : [live, 'Play at my piano'];
  const note = rest
    ? nextCue.ease
    : repaired
      ? 'Two clean connections. Keep that feeling as you play through the whole piece.'
      : fix?.gap
        ? nextCue[fix.gap]
        : memory
          ? 'Close the score. Start at bar ' +
            w.restart +
            ' and play two bars without a cue.'
          : pending
            ? 'First performance saved. Come back another day for the second run.'
            : done && !p.refresh
              ? 'Two performance days, a memory start and your feedback are saved.'
              : p.days && !p.heard
                ? 'Invite ' +
                  (p.source === 'teacher' ? 'a teacher' : 'a listener') +
                  ' to watch and listen. Ask if the musical idea came through.'
                : (p.plan?.text ?? w.cue);
  return (
    <>
      {saved && (
        <p role="status" className="rc-saved">
          {fix
            ? 'Practice note saved.'
            : done
              ? 'Performance saved. All goals met.'
              : 'Review saved. Your place is here.'}
        </p>
      )}
      <section className="rc-cover" style={artwork(w.id)}>
        <span className="date-line">{size(p)}</span>
        <h2>{p.status}</h2>
        <p>{note}</p>
        <div className="fit-actions">
          {action && (
            <a className="action primary" href={action[0]}>
              {action[1]} <Icon name="arrow" size={16} />
            </a>
          )}
          {!rest && !prepare && action?.[0] !== live && (!finish || fix) && (
            <a className="text-link" href={live}>
              Play at my piano
            </a>
          )}
          {finish && (
            <a
              className="text-link"
              href={another && !rest ? workUrl(another.w) : programmeUrl(p.index)}
            >
              {another && !rest ? 'Next · ' + another.w.title : 'Back to programme'}{' '}
              <Icon name="arrow" size={15} />
            </a>
          )}
        </div>
      </section>
      {p.last && (
        <div className="rc-note">
          <small>
            {sourceText[p.last.r.source]} · {date(p.last.ts)}{' '}
            {p.last.r.bar ? ' · Bar ' + p.last.r.bar : ''}
          </small>
          <p>{p.last.r.note}</p>
          {p.last.take && (
            <a className="text-link" href={'#/portfolio?take=' + p.last.take.id + extra}>
              Play back <Icon name="waveform" size={15} />
            </a>
          )}
        </div>
      )}
      <section className="rc-box">
        <h3>{done ? 'Performance goals met' : 'Performance goals'}</h3>
        <ul className="rc-progress">
          <Status done={p.days >= 2}>
            {Math.min(p.days, 2)} of 2 days · Whole piece without prompts
          </Status>
          <Status done={p.recalled}>
            Start from memory · Bars {w.restart}–{w.restart + 1}
            {p.memory ? ' · MIDI checked' : ''}
          </Status>
          {p.source !== 'self' && <Status done={p.heard}>{sourceGoal(p)}</Status>}
          {w.independent && (
            <Status done={!!p.plan}>Prepare independently from your plan</Status>
          )}
        </ul>
        <small>
          {w.pedal
            ? 'Review movement, sound, phrasing and pedal on a suitable piano.'
            : 'Review movement, sound and phrasing.'}{' '}
          {p.source === 'self' ? 'You can review yourself. ' : ''}A printed score is fine
          for the whole run.
        </small>
      </section>
      {!rest && (
        <>
          <details
            className="fit-fold"
            open={!!p.learned && !prepare && !done && !pending && !fix}
          >
            <summary>Perform &amp; review</summary>
            {prepare ? (
              <a href={url + '&plan'} className="text-link">
                Save your plan first
              </a>
            ) : (
              <>
                <p>
                  Play the full {w.bars} bars in one take. A small slip is fine if you
                  carry on.
                </p>
                <div className="fit-actions">
                  <a className="action" href={live}>
                    Live review
                  </a>
                  <a className="text-link" href={'#/live?piece=' + w.id}>
                    Rehearse for an audience →
                  </a>
                  <a className="text-link" href={record()}>
                    Record on MIDI <Icon name="waveform" size={16} />
                  </a>
                  {whole.full && (
                    <a className="text-link" href={record(!selected)}>
                      {selected ? 'As written · Full range' : 'Use the 61-key copy'}
                    </a>
                  )}
                </div>
                <small>
                  Live reviews use your feedback. For a linked recording, play with the
                  click, cover every bar and keep the take.{' '}
                  {whole.full
                    ? selected
                      ? 'Using the 61-key copy.'
                      : 'Using written pitches.'
                    : ''}
                </small>
              </>
            )}
          </details>
          <details className="fit-fold">
            <summary>Practise one thing</summary>
            <p>{p.plan?.text ?? w.cue}</p>
            <div className="rc-links">
              <a href={prep.url}>
                {w.independent ? 'Read my score' : 'Learn in sections'}{' '}
                <small>{prep.learned ? 'Whole check passed' : size(p)}</small>
              </a>
              <a href={url + '&plan'}>
                {p.plan ? 'Edit my plan' : 'Choose my interpretation'}
              </a>
              {!prepare && (
                <>
                  <a href={recall}>
                    Start from memory{' '}
                    <small>
                      Bars {w.restart}–{w.restart + 1}
                    </small>
                  </a>
                  <a href={repair}>
                    Connect the bars <small>Through bar {bar}</small>
                  </a>
                  <a href={trainingUrl(whole, 'recover') + extra}>
                    Recover from a random bar
                  </a>
                  <a
                    href={
                      trainingUrl(
                        { ...whole, from: w.restart, to: w.restart + 1 },
                        'sound'
                      ) + extra
                    }
                  >
                    Listen for expression
                  </a>
                </>
              )}
            </div>
          </details>
        </>
      )}
      {!!(p.history.length || p.takes.length) && (
        <details className="fit-fold">
          <summary>My takes &amp; feedback</summary>
          {p.takes
            .filter((t) => !p.history.some((h) => h.take?.id === t.id))
            .map((t) => (
              <a
                key={t.id}
                className="text-link"
                href={url + '&take=' + encodeURIComponent(t.id)}
              >
                Review take · {date(t.ts)}
              </a>
            ))}
          {p.history.map((h) => (
            <div className="rc-note" key={h.r.ts}>
              <small>
                {date(h.ts)} · {sourceText[h.r.source]} · {h.ok ? 'Complete' : 'Practice'}
              </small>
              <p>{h.r.note}</p>
              {h.take && (
                <a className="text-link" href={'#/portfolio?take=' + h.take.id + extra}>
                  Hear this take
                </a>
              )}
            </div>
          ))}
        </details>
      )}
    </>
  );
}

export default function Programme({
  index,
  query,
  now,
}: {
  index: number;
  query: URLSearchParams;
  now: number;
}) {
  const { settings, sessions } = useProgressStore();
  const plan = programmePlan(index, settings, sessions, now);
  const p = plan.pieces.find((i) => i.w.id === query.get('work'));
  const requested = query.get('take');
  const take = p?.takes.find((t) => t.id === requested);
  const study =
    query.has('score') && p?.w.independent && isCourse(p.w.id) ? p.w.id : undefined;
  const sub = query.has('plan') || query.has('live') || !!requested || !!study;
  return (
    <section className="fit-panel rc">
      {!p ? (
        <Overview plan={plan} />
      ) : (
        <>
          <div className="fit-top">
            <a className="text-link" href={sub ? workUrl(p.w) : programmeUrl(index)}>
              <Icon name="previous" size={16} />{' '}
              {sub ? 'My performance' : 'Stage ' + (index + 1) + ' programme'}
            </a>
            <small>{p.w.role}</small>
          </div>
          <div>
            <h1>{p.w.title}</h1>
            {p.w.composer && <small>{p.w.composer}</small>}
          </div>
          {study ? (
            <Score id={study} title={p.w.title} />
          ) : query.has('plan') ? (
            <Intention p={p} />
          ) : (requested || query.has('live')) && !p.rest ? (
            requested && !take ? (
              <p>This recording doesn’t match a complete timed recital here.</p>
            ) : p.w.independent && !p.plan ? (
              <Intention p={p} />
            ) : (
              <ReviewRun p={p} take={take} now={now} />
            )
          ) : (
            <Detail p={p} plan={plan} saved={query.has('saved')} />
          )}
        </>
      )}
    </section>
  );
}
