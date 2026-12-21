import { useMemo, useState } from 'react';
import { store, useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { History, Reflection, Steps, StudioHeader } from '../coaching/Studio.tsx';
import type { Check } from '../coaching/review.ts';
import { useSound } from '../musicality/useSound.ts';
import { names } from '../curriculum/patterns.ts';
import Icon from '../Icon.tsx';
import { byId, url } from './course.ts';
import WristGuide from './WristGuide.tsx';
import Hands, { Seat } from './Hands.tsx';
import { fingerCue, sample } from './music.ts';
import { techniquePlan, type Ease } from './plan.ts';
import {
  movementPlan,
  movementUrl,
  areas,
  resetFor,
  type Feel,
  type MovementEntry,
  type Area,
  type Movement as Topic,
} from './movement.ts';

function StudyHands({ topic }: { topic: Topic }) {
  const ex = byId(topic.drill)!.exercise;
  const [picked, select] = useState(0);
  const sound = useSound();
  const notes = useMemo(() => sample(ex, 46).slice(0, topic.count), [ex, topic]);
  const index =
    sound.track === 'demo'
      ? Math.max(
          0,
          notes.findLastIndex((n) => n.at <= sound.position)
        )
      : picked;
  const guide = ex.fingers[index]!;
  return (
    <div className="move-view">
      <Hands hand={ex.hand} guide={guide} />
      <div className="move-keys">
        <div className="coach-actions">
          {ex.steps.slice(0, topic.count).map((s, i) => (
            <button
              key={i}
              aria-pressed={i === index}
              aria-label={
                'Note ' +
                (i + 1) +
                ' · ' +
                names(s.keys, ex) +
                ' · ' +
                fingerCue(ex.fingers[i]!)
              }
              onClick={() => {
                select(i);
                void sound.play('key' + i, [{ ...notes[i]!, at: 0 }]);
              }}
            >
              {names(s.keys, ex)}
            </button>
          ))}
        </div>
        <span>{fingerCue(guide)}</span>
        <button
          className="quiet"
          disabled={sound.busy}
          onClick={() => void sound.play('demo', notes, () => select(0))}
        >
          <Icon name="sound" size={16} />
          {sound.track === 'demo' ? 'Stop' : 'Hear it slowly'}
        </button>
        {sound.error && <small role="alert">{sound.error}</small>}
      </div>
    </div>
  );
}

export default function Movement({ id }: { id: string | null }) {
  const { settings, sessions } = useProgressStore();
  const clock = usePracticeTime();
  const [updated, setTime] = useState(0);
  const now = Math.max(clock, updated);
  const state = settings.technique;
  const plan = movementPlan(state?.movement, now);
  const [topic] = useState(
    () => plan.progress.find((p) => p.topic.id === id)?.topic ?? plan.next.topic
  );
  const progress = plan.progress.find((p) => p.topic === topic)!;
  const [step, go] = useState(0);
  const [before, mark] = useState<Feel>('At ease');
  const [tense, locate] = useState(false);
  const [note, write] = useState('');
  const [source, select] = useState<Check['source']>('self');
  const [saved, finish] = useState<MovementEntry>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const [stopped, stop] = useState(false);
  const resting = stopped || plan.stop || techniquePlan(sessions, now, state).pause;
  const next = plan.next.topic;
  const drill = byId(topic.drill)!;
  function move(i: number) {
    go(i);
    locate(false);
    window.scrollTo(0, 0);
  }
  async function save(after: Ease, area?: Area) {
    if (busy) return;
    if (after === 'stop') stop(true);
    wait(true);
    fail('');
    const ts = Date.now();
    const entry: MovementEntry = {
      ts,
      id: topic.id,
      source,
      clear: after === 'easy',
      before,
      after,
      area,
      note: note.trim(),
    };
    const old = store.settings.technique;
    try {
      await store.writeSettings({
        technique: {
          ...old,
          movement: [entry, ...(old?.movement ?? [])],
          ...(after === 'stop' ? { restAt: ts } : {}),
        },
      });
      setTime(ts);
      finish(entry);
      move(3);
    } catch {
      fail('Couldn’t save your check. Please try again.');
    } finally {
      wait(false);
    }
  }
  const spot = topic.id === 'feet' ? 'Feet' : topic.spot;
  const last = progress.last;
  return (
    <section className="tc tc-home coach coach-move">
      <StudioHeader
        title="Movement coach"
        back="#/technique"
        parent="Technique"
        topic={topic}
        progress={plan.progress}
        count={plan.count}
        href={movementUrl}
      />
      {!resting && !saved && (
        <Steps
          labels={['Notice', 'Try', 'Check']}
          index={step}
          back={busy ? undefined : move}
        />
      )}
      <section className="coach-panel">
        <div className="coach-line">
          <small>
            {topic.group} · {step === 0 ? 'At the bench' : topic.title}
          </small>
          {!resting && !saved && (
            <button className="quiet" disabled={busy} onClick={() => void save('stop')}>
              Pain · Stop
            </button>
          )}
        </div>
        {resting ? (
          <div className="coach-copy" role="status">
            <h2>Stop playing for today</h2>
            <p>
              Rest away from the keys. If discomfort persists, seek advice from a
              qualified health professional. Return only when comfortable.
            </p>
            {error && <button onClick={() => void save('stop')}>Retry save</button>}
            <a className="text-link" href="#/ear">
              Listen instead · Ear training <Icon name="arrow" size={16} />
            </a>
          </div>
        ) : saved ? (
          <div className="coach-copy" role="status">
            <h2>{saved.clear ? 'Keep that feeling' : 'Take a break'}</h2>
            <p>
              {saved.clear
                ? 'Carry the same ease into the first notes of the exercise. Check again on a different day.'
                : saved.area
                  ? resetFor[saved.area]
                  : topic.reset}
            </p>
            {saved.clear ? (
              <div className="coach-actions">
                <a className="action primary" href={url(drill)}>
                  Apply it · {drill.title} <Icon name="arrow" size={15} />
                </a>
                {next !== topic && (
                  <a className="text-link" href={movementUrl(next.id)}>
                    Next · {next.title}
                  </a>
                )}
              </div>
            ) : (
              <p>
                Come back only when comfortable. We’ll keep this movement ready to
                revisit.
              </p>
            )}
            <small>
              Saved on this device
              {saved.clear
                ? ' · ' +
                  progress.days +
                  (progress.days === 1 ? ' day' : ' days') +
                  ' marked comfortable'
                : ''}
            </small>
          </div>
        ) : step === 0 ? (
          <div className="coach-split">
            <div className="coach-copy">
              <h2>{topic.title}</h2>
              <p>{topic.notice}</p>
              {last && !last.clear && (
                <p className="coach-callout">
                  Last time · {last.area ? resetFor[last.area] : topic.reset}
                </p>
              )}
              <label>
                Where do you feel effort now?
                <select value={before} onChange={(e) => mark(e.target.value as Feel)}>
                  <option>At ease</option>
                  {areas.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
              {before !== 'At ease' && (
                <p className="coach-callout">{resetFor[before]}</p>
              )}
              <div className="coach-actions">
                <button className="primary" onClick={() => move(1)}>
                  Comfortable to try <Icon name="arrow" size={15} />
                </button>
                {before !== 'At ease' && (
                  <button disabled={busy} onClick={() => void save('tense', before)}>
                    Rest for now
                  </button>
                )}
              </div>
            </div>
            {topic.group === 'Wrist movement' || topic.id === 'carry' ? (
              <WristGuide id={topic.id} />
            ) : (
              <div className="move-figure">
                <Seat spot={spot} />
                <span>Notice your {spot.toLowerCase()}</span>
              </div>
            )}
          </div>
        ) : step === 1 ? (
          <div className="coach-split">
            <div className="coach-copy">
              <h2>One slow try</h2>
              <p>{topic.tryIt}</p>
              <small>At the piano · Stop at the first sign of discomfort.</small>
              <div className="coach-actions">
                <button className="primary" onClick={() => move(2)}>
                  I tried it <Icon name="arrow" size={15} />
                </button>
                <button
                  onClick={() => {
                    move(2);
                    locate(true);
                  }}
                >
                  I feel tension
                </button>
              </div>
            </div>
            <StudyHands topic={topic} />
          </div>
        ) : (
          <div className="coach-copy">
            <h2>{tense ? 'Where did you notice tension?' : topic.check}</h2>
            <p>
              {tense
                ? 'Stop and rest your hands. Choose the area you want to revisit.'
                : 'Let go of the keys and compare with how you felt at the start.'}
            </p>
            <Reflection
              note={note}
              edit={write}
              source={source}
              select={select}
              placeholder="What changed? (optional)"
            />
            <div className="coach-actions">
              {tense ? (
                <>
                  {areas.map((a) => (
                    <button key={a} disabled={busy} onClick={() => void save('tense', a)}>
                      {a}
                    </button>
                  ))}
                  <button disabled={busy} onClick={() => void save('tense')}>
                    Unsure
                  </button>
                  <button className="quiet" onClick={() => locate(false)}>
                    Back
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => void save('easy')}
                  >
                    Felt free
                  </button>
                  <button disabled={busy} onClick={() => locate(true)}>
                    Some tension
                  </button>
                </>
              )}
            </div>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
      <History
        history={progress.history}
        detail={(r) =>
          'Before · ' +
          r.before +
          ' → ' +
          (r.clear ? 'Felt free' : r.after === 'stop' ? 'Stopped' : (r.area ?? 'Tension'))
        }
      />
      <details className="coach-info">
        <summary>How to check your movement</summary>
        <p>
          Use a mirror or ask a teacher to watch from the side. Compare the first and last
          movement. What changed at the {topic.spot.toLowerCase()}? Try the same check in
          a piece.
        </p>
        <p>
          This is a self-check. MIDI cannot measure posture, pain or muscle tension. No
          camera is used.
        </p>
        <p>
          <a
            href="https://au.yamaha.com/en/musical-instruments/pianos/explore/musical-instrument-guide/piano/play/play002.html"
            target="_blank"
            rel="noreferrer"
          >
            Yamaha · Seating
          </a>{' '}
          ·{' '}
          <a
            href="https://www.berklee.edu/news/playing-life"
            target="_blank"
            rel="noreferrer"
          >
            Berklee · Movement
          </a>{' '}
          ·{' '}
          <a
            href="https://www.bapam.org.uk/return-to-play/"
            target="_blank"
            rel="noreferrer"
          >
            BAPAM · Returning to playing
          </a>
        </p>
      </details>
      <small>
        Check in at your piano. Only you or a teacher can assess how the movement feels
        and looks.
      </small>
    </section>
  );
}
