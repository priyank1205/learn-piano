import { compactScore, rangeUrl } from '../keyboard/range.ts';
import { studies, link as expressionLink } from '../expression/course.ts';
import { useState } from 'react';
import Icon from '../Icon.tsx';
import { progression } from '../mastery/progression.ts';
import { Evidence } from '../mastery/Checkpoint.tsx';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { speedOf } from '../lesson/plan.ts';
import { stepNames, WHOLE } from '../lesson/progress.ts';
import { recordUrl, trainingUrl } from '../performance/plan.ts';
import { artwork, piece, songUrl } from '../song/catalog.ts';
import { barLabel, passage, performanceClip } from '../song/course/music.ts';
import { courses } from '../song/course/plan.ts';
import { useScore } from '../song/editions/useScore.ts';
import { useAudition } from '../song/useAudition.ts';
import { useProgressStore } from '../store/index.ts';
import { barUrl, lessonUrl, studioUrl, type Work } from './course.ts';
import { diplomaPlan, whole, type Programme, type WorkProgress } from './plan.ts';
import { History, Intention, Review } from './Review.tsx';
import { useSave } from './useSave.tsx';
import Recital from './Recital.tsx';
import './diploma.css';

const finalUrl = '#/diploma?recital';
function Readiness({ now }: { now: number }) {
  const { settings, sessions } = useProgressStore();
  const route = progression(settings, sessions, now);
  const last = route.at(route.path.stages.at(-1)!);
  return (
    <details className="dp-info">
      <summary>
        {route.ready
          ? 'Selected stages mastered'
          : 'Am I ready for this? · Path checks open'}
      </summary>
      <p>
        Start here when you can play a Level 10 programme with reliable pulse, independent
        voices and comfortable movement. Already studied elsewhere? Try the stage exam or
        ask a teacher to hear a complete work.
      </p>
      <strong>
        Level 10 · {last.complete ? 'Mastery demonstrated' : 'Your progress'}
      </strong>
      <Evidence check={last} />
      {!route.ready && (
        <p>
          Explore freely or return to your path.{' '}
          <a className="text-link" href={route.href}>
            Stage {route.focus.number + 1} ·{' '}
            {route.next?.task?.title ?? route.focus.title} <Icon name="arrow" size={15} />
          </a>
        </p>
      )}
      <p>
        Each work needs two clean MIDI readings at practice tempo or a teacher’s positive
        live check. Then show control on two days, including one listener or teacher. A
        teacher’s check can count towards both.
      </p>
      <p>
        Use an expressive piano for feedback on touch and pedal. The app cannot detect
        physical ease or award an exam diploma.
      </p>
    </details>
  );
}
function AddToPractice({ plan }: { plan: Programme }) {
  const { settings } = useProgressStore();
  const active = !!settings.diploma?.active;
  const { busy, save, error } = useSave();
  return (
    <div className="dp-stack dp-opt">
      <div className="dp-pair">
        <strong>In daily practice</strong>
        <button
          aria-pressed={active}
          disabled={busy}
          onClick={() => void save({ active: !active })}
        >
          {active ? (
            <>
              <Icon name="check" size={15} /> Added
            </>
          ) : (
            'Add to Practise'
          )}
        </button>
      </div>
      <p>
        {active
          ? (plan.next
              ? 'Next up · ' + plan.next.work.name + '. '
              : 'Earlier works return for review. ') + 'Tap Added to pause.'
          : plan.next
            ? 'Add the course starting with ' +
              plan.next.work.name +
              '. Your path progress stays saved.'
            : 'Bring earlier works back for review.'}
      </p>
      {error}
    </div>
  );
}
function Map({ plan, selected }: { plan: Programme; selected?: WorkProgress }) {
  return (
    <aside className="dp-stack">
      <section className="dp-card dp-map">
        <h2>Course map</h2>
        {plan.parts.map((c, i) => (
          <details key={i} open={!!selected && c.pieces.includes(selected)}>
            <summary>
              <span>0{i + 1}</span>
              <b>{c.title}</b>
              <small>
                {c.pieces.filter((p) => p.done).length} / {c.pieces.length}
              </small>
              <Icon name="next" size={15} />
            </summary>
            <p>{c.goal}</p>
            {c.pieces.map((p) => (
              <a
                className="dp-row"
                href={studioUrl(p.work.id)}
                key={p.work.id}
                aria-current={selected === p ? 'page' : undefined}
              >
                <i style={artwork(p.work.id)} />
                <span>
                  {p.work.name}
                  <small>
                    {piece(p.work.id).composer} · {p.status}
                  </small>
                </span>
                <Icon name={p.done ? 'check' : 'next'} size={15} />
              </a>
            ))}
          </details>
        ))}
        <a
          className="dp-final"
          href={finalUrl}
          aria-current={!selected ? 'page' : undefined}
        >
          <Icon name="piano" size={18} /> Final recital{' '}
          <small>{plan.finished ? 'Complete' : '6 works'}</small>
          <Icon name="next" size={15} />
        </a>
      </section>
      <AddToPractice plan={plan} />
    </aside>
  );
}
const stageNames = { learn: 'Learn', shape: 'Shape', perform: 'Perform' };
type Step = keyof typeof stageNames;
function Learn({ p }: { p: WorkProgress }) {
  const { work: w, score, next } = p;
  return (
    <div className="dp-stack">
      <div className="dp-pair">
        <h2>{next?.title ?? 'Join the whole work'}</h2>
        <small>
          {score.ready} / {score.own} sections
        </small>
      </div>
      <p>
        {next?.spots[0]?.why ??
          'Keep playing through slips. After your take, go back to just the join that broke the pulse.'}
      </p>
      <div className="dp-line" aria-label="Section progress">
        {score.sections.map((s, i) => (
          <a
            href={lessonUrl(w, s.id)}
            aria-label={s.section!.title}
            key={s.id}
            data-done={s.passed}
            aria-current={next === s.section ? 'step' : undefined}
          >
            {s.passed ? <Icon name="check" size={14} /> : i + 1}
          </a>
        ))}
      </div>
      <div className="dp-actions">
        <a className="text-link" href={lessonUrl(w)}>
          All sections &amp; drills <Icon name="arrow" size={15} />
        </a>
        <a className="text-link" href={rangeUrl(w.id)}>
          Check the 88-key version →
        </a>
        <a className="text-link" href={songUrl(w.id, 'classical')}>
          Full score
        </a>
      </div>
      <details className="dp-info">
        <summary>When should I speed up?</summary>
        <p>
          Learn the hands separately. Join at {speedOf(w.tempo, 0)} bpm, then try{' '}
          {speedOf(w.tempo, 1)}. Stop adding speed as soon as you need extra effort.
        </p>
        <p>
          The pulse check asks for 97% accuracy and 85% on time at {speedOf(w.tempo, 2)}{' '}
          bpm, twice. Try a freer tempo in Shape. Agree on a musical performance pace with
          your teacher.
        </p>
        <p>{w.keyboard}</p>
      </details>
    </div>
  );
}
function Shape({ p }: { p: WorkProgress }) {
  const { work: w } = p;
  const focus = p.repair?.bar ?? w.recover;
  const total = courses[w.id].bars;
  const s = {
    ...whole(w, compactScore(useProgressStore().settings)),
    from: Math.max(1, focus - 1),
    to: Math.min(total, focus + 2),
  };
  return (
    <div className="dp-stack">
      <h2>Start at bar {focus}</h2>
      <p>
        {w.sections.find((section) => section.from <= focus && focus <= section.to)?.look}{' '}
        Hear the entry in silence. Play through the next change without a run-up, then
        join it to the bar before.
      </p>
      <div className="dp-actions">
        <a className="action" href={trainingUrl({ ...s, from: focus }, 'memory')}>
          Test recall
        </a>
        <a className="action" href={trainingUrl(s, 'repair')}>
          Build speed
        </a>
        <a className="text-link" href={trainingUrl(s, 'sound')}>
          Compare sound
        </a>
      </div>
      <p>{w.keyboard}</p>
      <Intention id={w.id} />
      <h3>Expressive studies</h3>
      <div className="dp-actions">
        {studies
          .filter((t) => t.song === w.id)
          .map((t) => (
            <a key={t.id} href={expressionLink(t)} className="text-link">
              {barLabel(t)} · {t.title} →
            </a>
          ))}
      </div>
    </div>
  );
}
function Perform({ p, now }: { p: WorkProgress; now: number }) {
  const { work: w, runs, score } = p;
  const { settings } = useProgressStore();
  const [written, set] = useState(!compactScore(settings));
  const intention = settings.diploma?.intentions?.[w.id];
  return (
    <div className="dp-stack">
      <h2 id="dp-perform" tabIndex={-1}>
        One take, from silence
      </h2>
      <p>
        {intention || w.intro} Play all {courses[w.id].bars} bars at a pace you can
        sustain. Keep going through slips.
      </p>
      <label className="dp-attach">
        <input
          type="checkbox"
          checked={written}
          onChange={(e) => set(e.target.checked)}
        />{' '}
        Record pitches as written
      </label>
      <div className="dp-actions">
        <a
          className="action"
          href={recordUrl(whole(w, !written), 'audience') + '&diploma=' + w.id}
        >
          Record with MIDI <Icon name="arrow" size={15} />
        </a>
        <a className="text-link" href="#/exam?review">
          Ask a teacher
        </a>
        <a className="text-link" href={lessonUrl(w)}>
          Revisit the score
        </a>
      </div>
      <p className="dp-callout">
        {score.passed
          ? 'MIDI pulse check passed.'
          : runs.teacher
            ? 'Live score check logged with a teacher.'
            : 'Pass the whole score twice on MIDI or have a teacher check it in person.'}{' '}
        {Math.min(runs.days, 2)} / 2 controlled days.{' '}
        {runs.heard
          ? 'Listener feedback logged.'
          : 'Include a listener on at least one day.'}
      </p>
      <Review p={p} now={now} />
    </div>
  );
}
function Sample({ work, from }: { work: Work; from: number }) {
  const compact = compactScore(useProgressStore().settings);
  useScore(work.id);
  const { listening, listenScore, busy, issue } = useAudition();
  const span = { from, to: Math.min(from + 1, courses[work.id].bars) };
  return (
    <>
      <button
        disabled={busy}
        onClick={() =>
          void listenScore(
            work.id,
            performanceClip(
              passage(work.id, span, 'together', compact),
              speedOf(work.tempo, 1)
            )
          )
        }
      >
        <Icon name={listening ? 'pause' : 'sound'} size={16} />
        {listening ? 'Stop' : 'Hear ' + barLabel(span).toLowerCase()}
      </button>
      {issue && <p role="alert">{issue}</p>}
    </>
  );
}
function Assignment({
  p,
  plan,
  now,
  query,
}: {
  p: WorkProgress;
  plan: Programme;
  now: number;
  query: URLSearchParams;
}) {
  const { work: w, next, score, runs } = p;
  const chapter = plan.parts.find((c) => c.pieces.includes(p))!;
  const focus = p.repair?.bar ?? w.recover;
  const first = p.repair ? focus : (next?.spots[0]?.bars[0] ?? 1);
  const page = query.get('step');
  const [step] = useState<Step>(() =>
    page === 'shape' || page === 'learn' || page === 'perform'
      ? page
      : p.prepared && !p.repair
        ? 'perform'
        : 'learn'
  );
  const href = (k: Step) => studioUrl(w.id) + '&step=' + k;
  const early = !!next && !score.attempts.length && !p.repair;
  const onward = p.done && !p.repair;
  const url = onward
    ? plan.next
      ? studioUrl(plan.next.work.id)
      : finalUrl
    : step === 'learn'
      ? p.repair
        ? barUrl(w, focus)
        : lessonUrl(w, next?.id ?? WHOLE)
      : step === 'shape'
        ? href('perform')
        : undefined;
  const cta = onward
    ? 'Next assignment'
    : step === 'learn'
      ? early
        ? 'Start with bars ' + first + '–' + (first + 1)
        : p.repair
          ? 'Revisit bar ' + focus
          : score.passed
            ? 'Play through'
            : 'Continue · ' + stepNames[score.next.next]
      : step === 'shape'
        ? 'Perform'
        : 'Perform & review';
  const meta = piece(w.id);
  return (
    <div className="dp-stack">
      <section className="dp-hero" style={artwork(w.id)}>
        <small>
          {chapter.title} · {meta.composer} · {meta.reference}
        </small>
        <h2>{w.name}</h2>
        <p>
          {step === 'perform'
            ? w.question
            : step === 'shape'
              ? w.intro
              : (next?.look ?? w.intro)}
        </p>
        <div className="dp-actions">
          {url ? (
            <a className="action primary" href={url}>
              {cta} <Icon name="arrow" size={16} />
            </a>
          ) : (
            <button
              className="primary"
              onClick={() => {
                const heading = document.getElementById('dp-perform');
                heading?.focus({ preventScroll: true });
                heading?.scrollIntoView({ block: 'start' });
              }}
            >
              {cta} <Icon name="arrow" size={16} />
            </button>
          )}
          <Sample work={w} from={step === 'shape' ? focus : first} />
        </div>
      </section>
      <section className="dp-card dp-stack">
        <div role="navigation" className="dp-tabs" aria-label="Work steps">
          {(Object.keys(stageNames) as Step[]).map((k, i) => (
            <a href={href(k)} key={k} aria-current={k === step ? 'step' : undefined}>
              {i + 1} · {stageNames[k]}
            </a>
          ))}
        </div>
        {p.repair && (
          <aside className="dp-callout">
            <strong>Last review · {p.status}</strong>
            <p>{p.repair.note}</p>
            {!p.repair.ease && (
              <a href="#/technique?movement=pause">Check for tension before returning</a>
            )}
          </aside>
        )}
        {p.pending && (
          <p className="dp-callout">
            Today’s take counts. Play again on another day to see what stayed with you.
          </p>
        )}
        {step === 'learn' ? (
          <Learn p={p} />
        ) : step === 'shape' ? (
          <Shape p={p} />
        ) : (
          <Perform p={p} now={now} />
        )}
        <History history={runs.history} />
      </section>
    </div>
  );
}
export default function Diploma({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const clock = usePracticeTime();
  const now = Math.max(
    clock,
    s.settings.diploma?.reviews?.at(-1)?.ts ?? 0,
    s.sessions.at(-1)?.endTs ?? 0
  );
  const plan = diplomaPlan(s.settings, s.sessions, now);
  // A saved review may advance the plan. Keep the just-reviewed page in view.
  const [id] = useState(() =>
    query.has('recital')
      ? undefined
      : (plan.pieces.find((p) => p.work.id === query.get('work'))?.work.id ??
        plan.next?.work.id)
  );
  const selected = plan.pieces.find((p) => p.work.id === id);
  return (
    <div className="dp-studio dp-stack">
      <div className="dp-pair dp-top">
        <a className="text-link" href="#/path?stage=virtuoso">
          <Icon name="previous" size={15} /> Level 10
        </a>
        {selected !== plan.next && (
          <a
            className="text-link"
            href={plan.next ? studioUrl(plan.next.work.id) : finalUrl}
          >
            My assignment <Icon name="arrow" size={14} />
          </a>
        )}
      </div>
      <div className="dp-pair dp-title">
        <h1>Diploma studio</h1>
        <div>
          <small>
            {plan.count} of {plan.pieces.length} works ready
          </small>
          <progress
            aria-label="Works ready"
            value={plan.count}
            max={plan.pieces.length}
          />
        </div>
      </div>
      <div className="dp-grid">
        {selected ? (
          <Assignment p={selected} plan={plan} now={now} query={query} />
        ) : (
          <Recital plan={plan} now={now} />
        )}
        <Map plan={plan} selected={selected} />
      </div>
      <a className="text-link" href="#/musicality?expression">
        Expressive mastery · Shape a complete performance →
      </a>
      <a className="text-link" href="#/ensemble">
        Ensemble playing
      </a>
      <a
        className="text-link"
        href={selected ? '#/live?piece=' + selected.work.id : '#/live'}
      >
        Prepare for a live performance →
      </a>
      <Readiness now={now} />
      <a
        className="text-link"
        href={selected ? '#/concert?piece=' + selected.work.id : '#/concert?diploma'}
      >
        Check concert readiness →
      </a>
      {plan.due && plan.due !== selected && (
        <a href={studioUrl(plan.due.work.id)} className="text-link">
          Refresh · {plan.due.work.name} <Icon name="arrow" size={14} />
        </a>
      )}
    </div>
  );
}
