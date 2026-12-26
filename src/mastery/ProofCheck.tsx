import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { session, useAudioTick } from '../audio/index.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { handsOff, choices, currentVisit } from '../daily/schedule.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import { useTake, type Played } from '../exam/useStage.ts';
import { midi, type NormalizedEvent } from '../midi.ts';
import Sheet from '../reading/Sheet.tsx';
import '../reading/reading.css';
import { useAudition } from '../song/useAudition.ts';
import { store } from '../store/index.ts';
import { dayStart } from '../store/weeks.ts';
import { asOf, usePracticeTime } from '../journey/usePracticeTime.ts';
import { subjects, skillUrl, type SkillProfile } from './skills.ts';
import {
  briefs,
  newChallenge,
  evaluate,
  recordProof,
  type Challenge,
  type Decision,
} from './challenge.ts';
import { marksText, needsListener, passes, thresholds, type Proof } from './proof.ts';

type Turn = { task: Challenge; played: Played; decision: Decision };
function Play({
  task,
  done,
  stop,
  known,
}: {
  task: Challenge;
  done: (t: Turn) => void;
  stop: () => void;
  known: (at: number) => void;
}) {
  const { study, page, score, bpm, question } = task;
  const [decision, set] = useState<Decision>({});
  const [listens, count] = useState(0);
  const [until, wait] = useState(0);
  const [error, fail] = useState('');
  const ear = page.course === 'ear';
  const creative = page.course === 'improv';
  const listen = ear || creative;
  const tick = useAudioTick(until > 0, 90);
  const hearing = until > 0 && tick < until;
  const take = useTake(
    study,
    bpm,
    false,
    (p) => (p.take.notes.length ? done({ played: p, decision, task }) : stop()),
    stop,
    { active: true, halt: stop }
  );
  const receive = useEffectEvent((event: NormalizedEvent) => {
    if (event.type === 'cc') return;
    if (event.type === 'on' && (!take.running || take.beat < -0.5)) {
      stop();
      return;
    }
    take.play({ pitch: event.pitch, ts: event.ts, down: event.type === 'on', event });
  });
  useEffect(() => midi.subscribe((e) => receive(e)), []);
  const desk = useRef<HTMLElement>(null);
  useEffect(() => {
    if (take.running) desk.current?.scrollIntoView({ block: 'nearest' });
  }, [take.running]);
  function hear() {
    const clip = session.playClip(
      study.steps.map((s, i) => ({
        pitch: s.keys[0]!,
        at: (s.at * 60) / bpm,
        duration:
          (Math.min(0.9, ((study.steps[i + 1]?.at ?? study.beats) - s.at) * 0.9) * 60) /
          bpm,
      }))
    );
    if (!clip) {
      fail('Audio could not start. Check your sound and try again.');
      return;
    }
    count((n) => n + 1);
    wait(clip.endsAtMs);
  }
  const canStart =
    !hearing &&
    (!listen || listens > 0) &&
    (!question || decision.prediction !== undefined) &&
    (page.course !== 'musicality' || decision.intention !== undefined);
  const bar = score
    ? Math.min(score.bars - 1, Math.max(0, Math.floor(take.beat / study.meter)))
    : 0;
  return (
    <section className="fit-hero proof-play" ref={desk}>
      <div className="date-line">
        {bpm} bpm · {study.meter} clicks in · One take
      </div>
      <h2>{task.title}</h2>
      <p>{task.instruction}</p>
      {task.spelled && <strong>{task.spelled}</strong>}
      {score && (
        <div className="read-paper">
          <Sheet score={score} bar={bar} whole={!take.running} />
        </div>
      )}
      {!take.running ? (
        <>
          {listen && (
            <button disabled={hearing || listens >= 2} onClick={hear}>
              {hearing
                ? 'Listening…'
                : listens === 0
                  ? 'Hear the phrase'
                  : listens === 1
                    ? 'Listen once more'
                    : 'Both listens used'}
            </button>
          )}
          {question && (
            <>
              <strong>{question.ask}</strong>
              <div className="fit-actions">
                {question.options.map((o, i) => (
                  <button
                    key={o}
                    aria-pressed={decision.prediction === i}
                    disabled={decision.prediction !== undefined}
                    onClick={() => set({ prediction: i })}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </>
          )}
          {page.course === 'musicality' && (
            <>
              <strong>Choose a contrast. Keep it private.</strong>
              <div className="fit-actions">
                {task.contrasts.map((o, i) => (
                  <button
                    key={o}
                    aria-pressed={decision.intention === i}
                    onClick={() => set({ intention: i })}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </>
          )}
          <small>Wait for the count-in. Playing early will stop the check.</small>
          <div className="fit-actions">
            <button
              className="primary"
              disabled={!canStart || take.busy}
              onClick={() => void take.begin()}
            >
              Start count-in
            </button>
            {decision.prediction === undefined && (
              <button disabled={hearing || take.busy} onClick={() => known(Date.now())}>
                I know this music
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="fit-actions">
          <strong role="status">
            {take.count ? 'Join in ' + take.count : 'Keep going'}
          </strong>
          <button onClick={take.halt}>Stop</button>
        </div>
      )}
      {(take.error || error) && <p role="alert">{take.error || error}</p>}
    </section>
  );
}

function Review({ turn, finish }: { turn: Turn; finish: (d: Decision) => void }) {
  const { task, decision } = turn;
  const { course, phase } = task.page;
  const [d, set] = useState(decision);
  const witness = needsListener(course, phase);
  if (course === 'technique')
    return (
      <section className="fit-hero">
        <h2>Did the movement feel easy?</h2>
        <p>Comfort is part of the check.</p>
        <div className="fit-actions">
          <button onClick={() => finish({ easy: true })}>Comfortable</button>
          <button onClick={() => finish({ easy: false })}>I felt tension · Rest</button>
        </div>
      </section>
    );
  const music = course === 'musicality';
  const options = music
    ? [...task.contrasts, 'Hard to tell']
    : ['The connection was unclear', 'A recognisable opening and a new ending'];
  return (
    <section className="fit-hero">
      <span className="date-line">
        {witness ? 'Pass the device to your listener' : 'Your reflection'}
      </span>
      <h2>
        {music
          ? 'Which contrast came through?'
          : 'Did the answer grow out of the opening?'}
      </h2>
      <p>
        {witness
          ? 'Respond to the live sound before discussing the intention.'
          : 'Judge what you heard. This is your own observation.'}
      </p>
      {witness && (
        <div className="fit-actions">
          {(['listener', 'teacher'] as const).map((w) => (
            <button
              key={w}
              aria-pressed={d.witness === w}
              onClick={() => set({ ...d, witness: w })}
            >
              {w === 'teacher' ? 'Teacher' : 'Listener'}
            </button>
          ))}
        </div>
      )}
      <div className="fit-actions">
        {options.map((o, i) => (
          <button
            key={o}
            disabled={d.heard !== undefined}
            aria-pressed={d.heard === i}
            onClick={() => set({ ...d, heard: i })}
          >
            {o}
          </button>
        ))}
      </div>
      {witness && (
        <label>
          What did you hear?
          <textarea
            maxLength={240}
            value={d.note ?? ''}
            onChange={(e) => set({ ...d, note: e.currentTarget.value })}
            placeholder="One specific moment"
          />
        </label>
      )}
      <button
        className="primary"
        disabled={d.heard === undefined || (witness && (!d.note?.trim() || !d.witness))}
        onClick={() => finish(d)}
      >
        Save check
      </button>
    </section>
  );
}

export default function ProofCheck({
  skill,
  stage,
}: {
  skill: SkillProfile;
  stage: number;
}) {
  const { key, proof } = skill;
  const stageId = syllabus[stage]!.id;
  const back = skillUrl(key, stage);
  const [task, assign] = useState<Challenge>();
  const [turn, played] = useState<Turn>();
  const [result, report] = useState<Proof>();
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [stopped, stop] = useState(false);
  const [listener, confirm] = useState(false);
  const [phase] = useState(proof.phase);
  const alive = useRef(true);
  const { prepare, issue } = useAudition();
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const now = asOf(usePracticeTime(), store.sessions);
  const visit = currentVisit(store.settings.coach, now);
  const limit = thresholds(key);
  const rest = () =>
    choices(store.settings.coach, now).rest ||
    handsOff(store.settings, store.sessions, now);
  async function open(at: number, replace?: Challenge) {
    if (busy || rest()) return;
    setBusy(true);
    fail('');
    try {
      if (replace) {
        await store.writeSettings({
          skillPages: store.settings.skillPages?.map((p) =>
            p.ts === replace.page.ts ? { ...p, familiar: true } : p
          ),
        });
        assign(undefined);
      }
      const connected = await prepare(false);
      if (!alive.current) return;
      if (!connected) {
        if (!midi.connectedInput && !midi.error)
          fail(
            'Connect a MIDI keyboard to take this check. You can keep practising without it.'
          );
        return;
      }
      const c = await newChallenge(
        store.settings,
        store.sessions,
        stageId,
        key,
        phase,
        at
      );
      if (!alive.current || rest() || document.hidden) return;
      if (!midi.connectedInput) {
        fail('Keyboard disconnected. Reconnect and try again. No page was used.');
        return;
      }
      const pages = store.settings.skillPages ?? [];
      if (
        pages.some(
          (p) =>
            !p.familiar &&
            p.stage === stageId &&
            p.course === key &&
            dayStart(p.ts) === dayStart(c.page.ts)
        )
      ) {
        stop(true);
        return;
      }
      await store.writeSettings({ skillPages: [...pages, c.page] });
      assign(c);
    } catch {
      fail('Couldn’t open a fresh check. Your existing results are safe. Try again.');
    } finally {
      setBusy(false);
    }
  }
  async function save(t: Turn, d: Decision) {
    if (busy) return;
    const p = evaluate(t.task, t.played, store.settings, d);
    played({ ...t, decision: d });
    setBusy(true);
    fail('');
    try {
      const ts = Date.now();
      if (key === 'technique' && !d.easy)
        await store.writeSettings({
          technique: { ...store.settings.technique, restAt: ts },
        });
      const record = recordProof(
        p,
        t.task.bpm,
        ts,
        Math.max(1, t.played.end - t.played.origin)
      );
      await store.saveStudy(record, t.played.events, t.played.origin);
      report(p);
    } catch {
      fail('This check hasn’t been saved yet. Keep this page open and retry.');
    } finally {
      setBusy(false);
    }
  }
  function complete(t: Turn) {
    if (key === 'reading' || key === 'theory' || key === 'ear') void save(t, t.decision);
    else played(t);
  }
  const passed = result && passes(result);
  return (
    <main className="fit-panel proof-room">
      <div className="fit-top">
        <a className="text-link" href={back}>
          ← {subjects[key].title}
        </a>
        <small>
          Stage {stage + 1} · {phase === 'retain' ? 'Recall' : 'Transfer'}
        </small>
      </div>
      {result ? (
        <section className="fit-hero" role="status">
          <span className="date-line">Saved · {result.title}</span>
          <h1>
            {passed
              ? phase === 'retain'
                ? 'You retained it'
                : 'You used it on new music'
              : 'One thing to revisit'}
          </h1>
          <p>{result.cue}</p>
          <small>
            {marksText(result)}
            {result.witness ? ' · ' + result.witness + ' review' : ''}
          </small>
          {result.note && <p>“{result.note}”</p>}
          <TakePlayer
            first={result.take}
            firstLabel={{ title: 'Your check' }}
            example={result.example}
          />
          <p>
            {passed
              ? phase === 'retain'
                ? 'Next time, try it on an unfamiliar piece.'
                : 'Practise will bring it back in a month.'
              : rest()
                ? 'Stop here for today.'
                : 'Practise the change. A fresh check opens on a later day.'}
          </p>
          <div className="fit-actions">
            <a className="action primary" href={visit ? '#/daily' : back}>
              {visit ? 'Finish practice' : 'See your evidence'}
            </a>
            {!passed && !rest() && (
              <a className="text-link" href={skill.reviewUrl}>
                Practise this skill
              </a>
            )}
          </div>
        </section>
      ) : stopped ? (
        <section className="fit-hero">
          <h2>Check paused for today</h2>
          <p>
            No grade recorded. This page is now familiar. You’ll get a different one next
            time.
          </p>
          <a className="action primary" href={visit ? '#/daily' : back}>
            Continue
          </a>
        </section>
      ) : busy ? (
        <p role="status">{turn ? 'Saving your check…' : 'Preparing a fresh passage…'}</p>
      ) : turn ? (
        error ? (
          <button onClick={() => void save(turn, turn.decision)}>Retry save</button>
        ) : (
          <Review turn={turn} finish={(d) => void save(turn, d)} />
        )
      ) : task ? (
        <Play
          key={task.page.ts}
          task={task}
          stop={() => stop(true)}
          done={complete}
          known={(at) => void open(at, task)}
        />
      ) : !proof.ready || rest() ? (
        <section className="fit-hero">
          <h2>{rest() ? 'Rest today' : 'This check can wait'}</h2>
          <p>See the next step and your saved evidence for this skill.</p>
          <a className="action primary" href={back}>
            View skill
          </a>
        </section>
      ) : (
        <section className="fit-hero">
          <span className="date-line">One take · MIDI · No key lights</span>
          <h1>{phase === 'retain' ? 'What stayed with you?' : 'Try unfamiliar music'}</h1>
          <p>{briefs[key]}</p>
          {proof.needsListener && (
            <label>
              <input
                type="checkbox"
                checked={listener}
                onChange={(e) => confirm(e.target.checked)}
              />{' '}
              A listener or teacher is here to give feedback.
            </label>
          )}
          <small>
            {key === 'improv'
              ? 'Keep the opening exact. Invent the rest.'
              : 'Aim for ' + Math.round(limit.notes * 100) + '% correct notes.'}{' '}
            Land at least {Math.round(limit.pulse * 100)}% on time. After opening, a stop
            or interruption means a new check another day.
          </small>
          <button
            className="primary"
            disabled={proof.needsListener && !listener}
            onClick={() => void open(Date.now())}
          >
            Connect &amp; reveal
          </button>
          <a className="text-link" href={skill.reviewUrl}>
            Practise instead
          </a>
        </section>
      )}
      {(error || issue) && <p role="alert">{error || issue}</p>}
    </main>
  );
}
