import { Suspense, useState } from 'react';
import ConnectButton from '../ConnectButton.tsx';
import Icon from '../Icon.tsx';
import { syllabus } from '../curriculum/syllabus.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import { paperNames } from '../exam/plan.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { stageOf } from '../lesson/stages.ts';
import { useMidiState } from '../midi.ts';
import { programmePlan } from '../recital/plan.ts';
import { programmeUrl } from '../recital/programmes.ts';
import { artwork } from '../song/catalog.ts';
import { useProgressStore } from '../store/index.ts';
import CheckIn from './Check.tsx';
import Pilot from './Pilot.tsx';
import Teacher from './Teacher.tsx';
import { unblind } from './review.ts';
import {
  flowText,
  label,
  latestCheck,
  meets,
  pct,
  progressPlan,
  recallText,
  targets,
  url,
  type Check,
  type ProgressPlan,
} from './plan.ts';
import '../mastery/skills.css';
import './validation.css';

const delta = (v?: number) => (v === undefined ? '' : (v > 0 ? '+' : '') + v + ' pts');
const describe = (t: Check) =>
  t.measured
    ? pct(t.measured.accuracy) + ' notes · ' + pct(t.measured.pulse) + ' on time'
    : flowText[t.flow];

function Findings({ p }: { p: ProgressPlan }) {
  const { first, last, diff, feedback, practice } = p;
  if (!first || !last) return null;
  const listener = feedback && unblind(feedback, last.reverse);
  const preference = {
    later: 'preferred your later take',
    first: 'preferred your first take',
    same: 'heard little difference',
    unsure: 'wasn’t sure',
  };
  return (
    <section className="proof-box">
      <span className="date-line">
        {last.measured ? 'Measured on MIDI' : 'Your self-review'} · {label(last.ts)}
      </span>
      <h2>{diff?.title ?? 'Starting point saved'}</h2>
      {diff && first.measured && last.measured ? (
        <div className="proof-grid">
          <div>
            <small>Correct notes</small>
            <strong>
              {pct(first.measured.accuracy)} → {pct(last.measured.accuracy)}
            </strong>
            <span>{delta(diff.notes)}</span>
          </div>
          <div>
            <small>On time</small>
            {diff.pulse !== undefined ? (
              <>
                <strong>
                  {pct(first.measured.pulse)} → {pct(last.measured.pulse)}
                </strong>
                <span>{delta(diff.pulse)}</span>
              </>
            ) : (
              <p>Timing held out. Setup, calibration or timestamps changed.</p>
            )}
          </div>
        </div>
      ) : (
        <p>
          {diff && <>{flowText[first.flow]} → </>}
          {describe(last)}
        </p>
      )}
      {last.measured && <small>Flow · {flowText[last.flow]}</small>}
      {last.recall && (
        <p>
          Before seeing the score · {recallText[last.recall]}
          {last.memory ? ' · ' + pct(last.memory.accuracy) + ' notes' : ''}
        </p>
      )}
      {last.measured && (
        <details>
          <summary>How the check works</summary>
          <p>
            Correct notes include early and late attacks. On time counts correct attacks
            that matched the beat. Extra notes count against both. The target is 90%
            correct and 85% on time with every bar attempted. The memory check uses 90%
            correct without the score.
          </p>
          <small>
            These checks can’t assess tone, ease of movement or interpretation.
          </small>
        </details>
      )}
      {listener && (
        <p>
          Your {listener.role} {preference[listener.preference]}.{' '}
          {listener.last === 'ready'
            ? 'They rated the later take secure.'
            : listener.last === 'work'
              ? 'They heard room for improvement.'
              : 'They couldn’t rate the later take.'}
          {last.measured &&
            listener.last !== 'unsure' &&
            last.measured.timingReliable &&
            (listener.last === 'ready') !== meets(last.measured) &&
            ' The app and listener disagree. Listen to the tricky bar together before moving on.'}
        </p>
      )}
      {p.reading && (
        <p>
          Fresh sight-reading on the same two days · {pct(p.reading.start)} →{' '}
          {pct(p.reading.final)} notes.{' '}
          {p.reading.final > p.reading.start
            ? 'Accuracy rose on a new page.'
            : p.reading.final === p.reading.start
              ? 'Accuracy held steady on a new page.'
              : 'Accuracy fell on the new page.'}{' '}
          The scores vary in difficulty.
        </p>
      )}
      {diff ? (
        <small>
          Compared with {label(first.ts)} · {p.target.work.title} · {p.target.bars} ·{' '}
          {p.target.bpm} bpm.{' '}
          {!p.reading &&
            'One familiar passage can improve through repetition. Try fresh music too.'}
        </small>
      ) : (
        <small>
          {p.target.work.title} · {p.target.bars} · {p.target.bpm} bpm. Come back before
          warming up on {label(p.due!)} or any day after.
        </small>
      )}
      {practice && (
        <details>
          <summary>Practice &amp; check history · {p.history.length}</summary>
          <div className="proof-stack">
            <p>
              Since your first check{diff ? ' up to the latest one' : ''} ·{' '}
              {practice.days} practice days · {practice.minutes} min logged
            </p>
            {!!practice.sessions && (
              <p>
                Daily sessions with timers · {practice.planned} min planned ·{' '}
                {practice.actual} min active
              </p>
            )}
            {p.history.map((c) => (
              <div key={c.id} className="proof-row">
                <span>{label(c.ts)}</span>
                <span>
                  {describe(c)}
                  {c.reportedBar ? ' · Bar ' + c.reportedBar : ''}
                  {c.recall ? ' · ' + recallText[c.recall] : ''}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
      {first.measured && diff && last.measured && (
        <details>
          <summary>Hear both takes</summary>
          <TakePlayer
            first={first.measured.take}
            latest={last.measured.take}
            firstLabel={{ title: 'First', date: label(first.ts) }}
            latestLabel={{ title: 'Latest', date: label(last.ts) }}
          />
        </details>
      )}
    </section>
  );
}

function Transfer({ p, now }: { p: ProgressPlan; now: number }) {
  const s = useProgressStore();
  const programme = programmePlan(p.stage, s.settings, s.sessions, now);
  const reading = p.outside[0]!;
  return (
    <details className="fit-fold">
      <summary>
        Does it carry over?{' '}
        <small>{reading.last ? 'See fresh results' : 'Try fresh music'}</small>
      </summary>
      <div className="proof-stack">
        <p>
          Try a different task at this stage. Two papers a week apart give a second
          perspective. The music varies in difficulty.
        </p>
        {p.outside.map(({ paper, prior, last, href, status }) => (
          <a key={paper} className="proof-row" href={href}>
            <div>
              <strong>{paperNames[paper]}</strong>
              <small>
                {last
                  ? (prior
                      ? label(prior.ts) + ' · ' + pct(prior.exam.accuracy) + ' → '
                      : '') +
                    label(last.ts) +
                    ' · ' +
                    pct(last.exam.accuracy) +
                    ' notes'
                  : 'No independent result yet'}
              </small>
            </div>
            <span>
              {status.open ? 'Try paper' : status.repair ? 'Practise' : 'See exam'} →
            </span>
          </a>
        ))}
        <a className="proof-row" href={programmeUrl(p.stage)}>
          <div>
            <strong>Complete pieces</strong>
            <small>
              {programme.count} of {programme.pieces.length} ready at this stage
            </small>
          </div>
          <span>Perform →</span>
        </a>
      </div>
    </details>
  );
}
function Personal({ p, now }: { p: ProgressPlan; now: number }) {
  const { first, last, target, method, stage, base, open, due } = p;
  const midi = useMidiState();
  const wantsMidi = method === 'midi';
  const repeat = !!first && open;
  const { settings } = useProgressStore();
  const other = url(stage, wantsMidi ? 'self' : 'midi');
  return (
    <>
      <div className="fit-top">
        <h1>Am I improving?</h1>
        <select
          value={stage}
          aria-label="Check stage"
          onChange={(e) => (window.location.hash = url(Number(e.target.value), method))}
        >
          {syllabus.map((st, i) => (
            <option key={st.id} value={i}>
              {i + 1} · {st.title}
            </option>
          ))}
        </select>
      </div>
      {last && !open && <Findings p={p} />}
      <section className="fit-hero proof-hero" style={artwork(target.work.id)}>
        <span className="date-line">
          Stage {stage + 1} · {wantsMidi ? 'MIDI' : 'Self-review'} ·{' '}
          {open ? 'About 2 min' : 'Next check ' + label(due!)}
        </span>
        <h2>
          {!last ? target.work.title : repeat ? 'Before you warm up' : p.next.title}
        </h2>
        {open ? (
          <>
            <p>
              {repeat ? target.work.title + ' · ' : ''}
              {target.bars} ·{' '}
              {target.selection.part === 'right' ? 'Right hand' : 'Both hands'} ·{' '}
              {target.bpm} bpm
            </p>
            <p>
              {repeat
                ? 'Try it from memory first. Then play with the score, just like last time.'
                : 'Play once today. Repeat in a week at the same tempo. ' +
                  (wantsMidi
                    ? 'Compare notes and timing.'
                    : 'Compare how smoothly you play on your own piano.')}
            </p>
            {wantsMidi && !midi.connectedInput ? (
              <ConnectButton />
            ) : (
              <a className="action primary" href={base + '&check'}>
                {repeat ? 'Start weekly check' : 'Set my starting point'}{' '}
                <Icon name="arrow" size={17} />
              </a>
            )}
          </>
        ) : (
          <>
            <p>{p.next.text}</p>
            <a className="action primary" href={p.next.href}>
              {p.next.href.startsWith('#/exam') ? 'Open sight-reading' : 'Open practice'}{' '}
              <Icon name="arrow" size={17} />
            </a>
          </>
        )}
        <a className="text-link" href={other}>
          {wantsMidi ? 'Use self-review instead' : 'Use a MIDI keyboard'} →
        </a>
      </section>
      {!first && (
        <small>
          Personal checks don’t affect grades. No teacher needed. MIDI and self-reviews
          have separate histories.
        </small>
      )}
      {repeat && <Findings p={p} />}
      <Transfer p={p} now={now} />
      <details className="fit-fold">
        <summary>
          A second opinion <small>Optional</small>
        </summary>
        <div className="proof-stack">
          <p>
            A teacher can watch your movement and listen for tone, phrasing and pedal in
            person. Ask what improved and what to change next.
          </p>
          {first?.measured && p.diff ? (
            <>
              {p.history.slice(1).map((c) => {
                const v = settings.validation?.feedback?.[c.id];
                return v ? (
                  <p key={c.id}>
                    {label(c.ts)} · {v.role} · {v.next}
                  </p>
                ) : (
                  <a className="action" key={c.id} href={base + '&review=' + c.id}>
                    Blind review · First take and {label(c.ts)}
                  </a>
                );
              })}
            </>
          ) : (
            <small>
              After two weekly MIDI checks, a pianist or teacher can compare the takes
              without seeing dates or grades.
            </small>
          )}
          <small>
            For full stage performances,{' '}
            {stage < 3
              ? 'you can review yourself.'
              : stage < 7
                ? 'one successful performance per piece needs a listener or teacher.'
                : 'one successful performance per piece needs a teacher.'}{' '}
            Weekly checks are separate.
          </small>
          <a className="text-link" href="#/exam?review">
            Other performance reviews →
          </a>
        </div>
      </details>
      <a className="text-link" href={base + '&pilot'}>
        Taking part in a group study? →
      </a>
    </>
  );
}
export default function ProgressCheck({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const now = usePracticeTime();
  const midi = useMidiState();
  const [selection] = useState(() => {
    const latest = latestCheck(s.settings.validation, now);
    const index = Number(query.get('stage')) - 1;
    const stage = targets[index]
      ? index
      : latest
        ? targets.findIndex((t) => t.key === latest.key)
        : stageOf(s.settings, s.sessions, now);
    const requested = query.get('method');
    const method =
      requested === 'midi' || requested === 'self'
        ? requested
        : (latest?.method ?? (midi.connectedInput ? 'midi' : 'self'));
    return { stage, method } as const;
  });
  const p = progressPlan(selection.stage, selection.method, s.settings, s.sessions, now);
  const review = p.history
    .slice(1)
    .find(
      (c) =>
        c.id === query.get('review') &&
        !s.settings.validation?.feedback?.[c.id] &&
        !!c.measured
    );
  const checking = query.has('check') && p.open;
  const pilot = query.has('pilot');
  const child = !!review || checking || pilot;
  return (
    <div className="fit-panel proof">
      <div className="fit-top">
        <a className="text-link" href={child ? p.base : '#/journey'}>
          ← {child ? 'My progress' : 'Journey'}
        </a>
      </div>
      <Suspense fallback={<p role="status">Opening the passage…</p>}>
        {pilot ? (
          <Pilot plan={p} now={now} />
        ) : review && p.first?.measured ? (
          <Teacher plan={p} first={p.first} last={review} />
        ) : checking ? (
          <CheckIn plan={p} />
        ) : (
          <Personal p={p} now={now} />
        )}
      </Suspense>
    </div>
  );
}
