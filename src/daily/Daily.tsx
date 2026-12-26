import { AdjustToday, TodayFocus } from './Today.tsx';
import Launch from './Launch.tsx';
import { placeInSession, opening as firstMove, type Step } from './steps.ts';
import { planDay, destination } from './schedule.ts';
import Why from '../mastery/Why.tsx';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { slips } from '../teaching/diagnosis.ts';
import Classroom, { Guide } from '../teaching/Classroom.tsx';
import { demonstration } from './music.ts';
import { levelName } from './etudes.ts';
import Keyboard from '../ear/Keyboard.tsx';
import '../reading/reading.css';
import { useEffect, useReducer, useState, useRef } from 'react';
import Icon from '../Icon.tsx';
import MusicalitySession from '../musicality/Session.tsx';
import TechniqueSession from '../technique/Session.tsx';
import Studio from '../curriculum/Studio.tsx';
import Training from '../song/Training.tsx';
import { finale, songKeys } from '../song/score.ts';
import { piece } from '../song/catalog.ts';
import Instrument from '../first/Instrument.tsx';
import { skills } from '../first/profile.ts';
import { tracks, sessionTiming, type CoachPlan, type Track } from './coach.ts';
import { studyKey } from '../curriculum/syllabus.ts';
import TuneSpot from './TuneSpot.tsx';
import Spotlight from './Spotlight.tsx';
import Staff from '../curriculum/Staff.tsx';
import { audio, session, useAudioSession, beatIndexAt } from '../audio/index.ts';
import { midi, useMidiState } from '../midi.ts';
import { useProgressStore } from '../store/index.ts';
import { practice, usePractice } from '../drills/practice.ts';
import { templateForItem } from '../drills/registry.ts';
import { useGradeRunner } from '../grade/runner.ts';
import { stages, type Minutes } from './music.ts';
import { DailyFlow, names } from './flow.ts';
import Recap from './Recap.tsx';
import { syllabus } from '../curriculum/syllabus.ts';
import { longPlan } from '../lesson/today.ts';
import '../first/first.css';
import './daily.css';

function Ribbon({
  minutes,
  flow,
  plan = flow?.coach,
}: {
  minutes: Minutes;
  flow?: DailyFlow;
  plan?: CoachPlan;
}) {
  if (flow) {
    const here = placeInSession(flow.stage, flow.inLesson, plan);
    return (
      <div className="daily-here">
        <div aria-live="polite">
          <span>
            Step {here.index + 1} of {here.count}
          </span>
          <strong>{here.name}</strong>
        </div>
        <span>
          {flow.paused
            ? 'Paused'
            : flow.inLesson ||
                flow.assignment ||
                flow.musicality ||
                flow.technique ||
                flow.study
              ? flow.preview
                ? 'Unsaved preview'
                : 'At your pace'
              : flow.extended
                ? 'Looping'
                : 'Moves on automatically'}
        </span>
        <progress
          value={here.index + Math.min(1, flow.elapsed / flow.budget)}
          max={here.count}
          aria-label="Practice progress"
        />
      </div>
    );
  }
  const pick = plan?.pick;
  const labels: string[] = [...stages];
  const long = sessionTiming(minutes, plan);
  const lengths = [...long.stages];
  if (pick) {
    labels.splice(
      2,
      0,
      plan?.tune
        ? plan.tune.stagePiece
          ? 'Stage piece'
          : plan.tune.section
            ? 'Set piece'
            : 'Tune'
        : plan?.rehearsal
          ? plan.rehearsal.kind === 'memory'
            ? 'Memory'
            : 'Practice loop'
          : tracks[pick.track].name
    );
    lengths.splice(2, 0, long.focus);
  }
  return (
    <ol className={'daily-path' + (pick ? ' with-lesson' : '')} aria-label="Session plan">
      {labels.map((label, i) => {
        const duration = lengths[i]!;
        return (
          <li key={label} aria-label={label}>
            <span className="path-line" />
            <span>{label}</span>
            <small>
              {duration % 60 === 0
                ? duration / 60 + ' min'
                : duration % 60 === 30 && duration > 120
                  ? Math.floor(duration / 60) + '½ min'
                  : duration + ' sec'}
            </small>
          </li>
        );
      })}
    </ol>
  );
}

function Header({ flow, update }: { flow?: DailyFlow; update?: () => void }) {
  return (
    <header>
      <div className="masthead">
        <a href="#/" className="brand">
          <img src="/favicon.svg" width="33" height="33" alt="" />
          Learn Piano
        </a>
        {flow && !flow.done ? (
          <div className="daily-nav">
            {!flow.inLesson && !flow.paused && (
              <button
                disabled={flow.paused}
                onClick={() => {
                  flow.pause();
                  update?.();
                }}
              >
                <Icon name="pause" size={16} />
                Pause
              </button>
            )}
            {flow.inLesson && (
              <button
                className="quiet"
                disabled={flow.lessonSaving}
                onClick={() => {
                  flow.finish();
                  update?.();
                }}
              >
                Finish early <Icon name="close" size={16} />
              </button>
            )}
          </div>
        ) : (
          <a className="text-link" href="#/">
            Back home <Icon name="close" size={17} />
          </a>
        )}
      </div>
    </header>
  );
}

function CueRow({ flow }: { flow: DailyFlow }) {
  const listening = flow.countIn || flow.hearing;
  const hideEar =
    (flow.stage === 4 && !flow.hints) ||
    (((flow.task === 'recall' &&
      (flow.recall?.etude ||
        (flow.target.keys.length === 1 && flow.recall?.skill !== 'rhythm'))) ||
      flow.task === 'echo' ||
      (flow.focus === 'ear' && (flow.stage === 2 || flow.stage === 4))) &&
      (!flow.hints || listening));
  return (
    <div className={'cue-row' + (flow.etude ? ' study-cues' : '')} aria-label="Phrase">
      {flow.cues.map((cue, i) => {
        const selected = !listening && !flow.feedback && i === flow.cursor;
        const passed = flow.feedback || (!listening && i < flow.cursor);
        return (
          <div
            key={i}
            className={selected ? 'lit' : passed ? 'played' : ''}
            aria-current={selected ? 'step' : undefined}
          >
            {flow.etude && <small>{i + 1}</small>}
            {hideEar && !passed && i > 0 ? (
              <span>?</span>
            ) : flow.etude && cue.keys.length > 1 ? (
              <span className="stacked-keys" aria-label={cue.label}>
                {cue.label
                  .split(' + ')
                  .toReversed()
                  .map((n, j) => (
                    <b key={j}>{n}</b>
                  ))}
              </span>
            ) : (
              <span>{cue.label}</span>
            )}
            {!flow.etude && cue.keys.length > 1 && (
              <small>
                {flow.hints || passed
                  ? cue.keys
                      .map((n) => names({ ...cue, keys: [n] }).slice(0, -1))
                      .join(' · ')
                  : ' '}
              </small>
            )}
          </div>
        );
      })}
    </div>
  );
}

function coach(flow: DailyFlow) {
  if (flow.creative && flow.etude)
    return flow.etude.level >= 6
      ? 'Keep the pulse. Shape a different answer using the same notes.'
      : 'Keep the first two sounds. Invent your own ending.';
  if (flow.creative)
    return flow.focus === 'rhythm'
      ? 'Use the lit keys. Add a pause or try two quick taps.'
      : 'Change the rhythm or the last note. The piano will bring the original back.';
  if (flow.note) return flow.note;
  if (flow.hearing)
    return flow.notation
      ? 'Listen first. Follow the notes on the staff.'
      : 'Listen first. Play when the first card lights up.';
  if (flow.task === 'recall') {
    if (!flow.hints) return 'Try it from memory. Show keys or listen if you need help.';
    if (flow.preview && flow.target.keys.length > 1)
      return 'Tap each marked key to build the chord.';
    return 'Follow the marked keys at your own pace.';
  }
  if (flow.stage === 0 && flow.etude) return flow.etude.tip;
  if (flow.stage === 0)
    return flow.gentle
      ? 'Welcome back. Begin on middle C and take it slowly.'
      : flow.cues[0]?.label === 'E4'
        ? 'This time start on E and walk down to C.'
        : flow.loops
          ? 'Keep the same relaxed pace. Let each note ring.'
          : 'Play the marked keys, one at a time. Start on middle C.';
  if (flow.stage === 1)
    return 'Repeat what you heard, starting with ' + names(flow.cues[0]!) + '.';
  if (flow.countIn)
    return (
      (flow.meter === 3 ? 'Three' : 'Four') +
      ' clicks, then join the piano on the first beat.'
    );
  if (
    flow.stage === 2 &&
    flow.link &&
    !flow.loops &&
    flow.task === 'original' &&
    flow.hints
  )
    return flow.link;
  if (
    flow.stage === 3 &&
    flow.coach &&
    !flow.etude &&
    flow.cursor === flow.cues.length - 1
  )
    return flow.focus === 'rhythm'
      ? 'Next round, try your own rhythm.'
      : 'Next round, try your own ending.';
  if (flow.stage === 3 && flow.etude)
    return 'One group per click. Play stacked notes together.';
  if (flow.stage === 3)
    return flow.beatsPerCue === 1
      ? 'Play one note on each beat.'
      : 'Play each change with the bass. Hold for two beats.';
  if (flow.task === 'rest') return 'Let’s reset with two familiar notes.';
  if (flow.task === 'pair') return 'Let’s practise this one change slowly.';
  if (flow.task === 'stretch')
    return flow.etude
      ? 'Try the companion pattern, one change at a time.'
      : 'You have the shape. Try a different order.';
  if (flow.preview && flow.hints && flow.target.keys.length > 1)
    return 'Tap each marked key once to build the highlighted chord.';
  if (flow.stage === 4)
    return flow.hints
      ? 'Play the original phrase at your own pace. Each pass updates your latest take.'
      : 'Start on ' +
          (flow.etude ? flow.cues[0]!.label : names(flow.cues[0]!)) +
          '. Try the rest from memory or choose Show keys.';
  if (flow.etude) return flow.piece.tip;
  if (!flow.hints)
    return 'Play the phrase from memory. The guides are here if you need them.';
  if (flow.alternate) return flow.piece.tip;
  if (flow.focus === 'chords' && flow.cursor === 0)
    return 'Start with C, E and G together. Keep C and E down for the next chord.';
  if (flow.focus === 'chords' && flow.cursor === 2)
    return 'Keep C and A down. Slide E up to F.';
  if (flow.focus === 'chords' && flow.cursor === 3)
    return 'Keep C down and bring F and A back to E and G.';
  return flow.piece.tip;
}

function title(flow: DailyFlow) {
  if (flow.task === 'recall' && flow.recall?.song) return flow.recall.song;
  if (flow.task === 'recall')
    return flow.gentle
      ? 'A familiar start'
      : flow.recall?.yesterday
        ? 'From yesterday'
        : 'From last time';
  if (flow.stage === 0) return warmTitle(flow);
  if (flow.stage === 1)
    return flow.task === 'rest' ? 'Two familiar notes' : 'Echo the piano';
  if (flow.creative) return 'Make it yours';
  if (flow.stage === 3) return 'Play with the piano';
  if (flow.stage === 4) return flow.hints ? 'One more time' : 'From memory';
  if (flow.task === 'pair') return 'Two at a time';
  if (flow.task === 'stretch') return 'A small variation';
  if (flow.task === 'rest') return 'Take a breath';
  return flow.piece.title;
}

function warmTitle(flow: DailyFlow) {
  if (flow.etude) return flow.loops ? 'Find an easy pulse' : flow.etude.title;
  return flow.loops ? 'Find an easy rhythm' : 'Settle into the keys';
}

function Review({ flow }: { flow: DailyFlow }) {
  const runner = useGradeRunner();
  const item = flow.review!;
  const template = templateForItem(item);
  const view = template.view(item.params);
  const pulse = session.pulse;
  const beat = pulse ? beatIndexAt(pulse, flow.clock) : 0;
  const ear = template.promptMode === 'audio';
  const timed = !!pulse;
  const lead = timed && beat < 0;
  const instruction = ear
    ? runner.state === 'presenting'
      ? 'Listen to the two notes.'
      : 'Play the second note you heard.'
    : timed
      ? (lead ? 'After four clicks, ' : '') +
        (view.audition.length > 1
          ? view.secondary.split(' - ')[0] + '. Play up and down, two notes per beat.'
          : view.secondary)
      : view.audition.length > 1
        ? 'Play the chord together. ' + view.secondary + '.'
        : 'Find this note in any octave.';
  return (
    <>
      <h1>{ear ? 'By ear' : view.primary}</h1>
      <p aria-live="polite">{flow.note || instruction}</p>
      {timed && (
        <div className="daily-beats">
          {(lead
            ? ['1', '2', '3', '4']
            : Array.from({ length: pulse.beats }, (_, i) => String(i + 1))
          ).map((n, i) => (
            <span key={i} className={i === (lead ? beat + 4 : beat) ? 'on' : ''}>
              {n}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

function Question({ flow, update }: { flow: DailyFlow; update: () => void }) {
  const idea = flow.idea;
  const answered = flow.answer !== undefined;
  return (
    <section className="daily-stage coach-question">
      <div className="date-line">
        <Icon name="sparkle" />
        Music theory · Your phrase
      </div>
      <h1>
        {answered
          ? flow.answer === idea.answer
            ? 'You heard it'
            : idea.choices[idea.answer]
          : idea.question}
      </h1>
      <p role="status">
        {answered
          ? idea.why
          : flow.hearing
            ? 'Listen to the pattern you played.'
            : 'Choose what you noticed.'}
      </p>
      <div className="daily-actions">
        {answered ? (
          <button
            className="primary"
            onClick={() => {
              flow.returnToPhrase();
              update();
            }}
          >
            Play from the staff <Icon name="arrow" />
          </button>
        ) : (
          idea.choices.map((option, i) => (
            <button
              key={option}
              onClick={() => {
                flow.answerIdea(i);
                update();
              }}
            >
              {option}
            </button>
          ))
        )}
      </div>
      <div className="daily-actions">
        <button
          disabled={flow.hearing}
          onClick={() => {
            flow.hear();
            update();
          }}
        >
          <Icon name="sound" />
          Hear again
        </button>
        {!answered && (
          <button
            className="quiet"
            onClick={() => {
              flow.returnToPhrase();
              update();
            }}
          >
            Keep playing <Icon name="arrow" />
          </button>
        )}
      </div>
    </section>
  );
}

function PracticeView({ flow, update }: { flow: DailyFlow; update: () => void }) {
  const device = useMidiState();
  const ready = !!device.connectedInput || flow.preview;
  const { stage, review } = flow;
  const here = placeInSession(stage, flow.inLesson, flow.coach);
  const songId = flow.task === 'recall' ? flow.recall?.songId : undefined;
  const wide = songId && piece(songId).range;
  const etude = flow.etude;
  const pitches =
    etude && !songId && !review
      ? [...flow.cues, ...etude.cues].flatMap((c) => c.keys)
      : undefined;
  const playing = stage === 3;
  const act = (fn: () => void) => () => {
    fn();
    update();
  };
  const view = review ? templateForItem(review).view(review.params) : null;
  const guide = flow.creative
    ? [...new Set(flow.cues.flatMap((c) => c.keys))]
    : review
      ? flow.feedback || !!session.pulse
        ? view!.audition
        : []
      : flow.hints && !flow.countIn && !flow.hearing && !flow.feedback
        ? flow.target.keys
        : [];
  const onBeat = flow.musicBeat;
  return (
    <>
      <Ribbon minutes={flow.minutes} flow={flow} />
      {flow.inLesson ? (
        flow.work.tune ? (
          <TuneSpot flow={flow} update={update} />
        ) : (
          <Spotlight flow={flow} update={update} />
        )
      ) : flow.paused ? (
        <section className="daily-stage daily-paused">
          <h1>{ready ? 'Take your time' : 'Keyboard disconnected'}</h1>
          <p>
            {ready
              ? 'Your clock is paused. Resume from the start of this phrase.'
              : 'Reconnect the USB cable to continue here.'}
          </p>
          <div className="daily-actions">
            <button
              className="primary"
              disabled={!ready}
              onClick={() => {
                flow.resume(performance.now());
                update();
              }}
            >
              <Icon name="play" />
              Resume · {here.name}
            </button>
            <button onClick={act(() => flow.finish())}>Finish for today</button>
          </div>
          <details className="session-overview">
            <summary>See the full session</summary>
            <Ribbon minutes={flow.minutes} plan={flow.coach} />
          </details>
        </section>
      ) : flow.question ? (
        <Question flow={flow} update={update} />
      ) : (
        <>
          <section className={'daily-stage' + (playing ? ' along' : '')}>
            <div className="date-line">
              <Icon
                name={
                  playing
                    ? 'waveform'
                    : stage === 1
                      ? 'repeat'
                      : stage === 2
                        ? 'sparkle'
                        : 'piano'
                }
                size={16}
              />
              {playing
                ? flow.bpm + ' bpm'
                : stage === 0
                  ? etude
                    ? levelName(etude.level)
                    : 'Right hand'
                  : stage === 1
                    ? review
                      ? 'From your drills'
                      : 'By ear'
                    : etude
                      ? levelName(etude.level) + ' · ' + flow.cues.length + ' moves'
                      : skills[flow.focus]}
            </div>
            {review ? (
              <Review flow={flow} />
            ) : (
              <>
                <h1>{title(flow)}</h1>
                <p aria-live="polite" className={flow.feedback ? 'positive' : ''}>
                  {coach(flow)}
                </p>
                {flow.notation ? (
                  <Staff
                    study={{
                      title: flow.piece.title,
                      steps: flow.cues.map((c, i) => ({ at: i, keys: c.keys })),
                      beats: flow.cues.length,
                      meter: flow.meter,
                      flat: etude?.flat,
                      spelling: etude?.spelling,
                    }}
                    cursor={flow.cursor}
                  />
                ) : flow.creative ? (
                  <div className="coach-palette">
                    {[...new Set(flow.cues.flatMap((c) => c.keys))].map((n) => (
                      <span key={n}>{names({ keys: [n], label: '', bass: [] })}</span>
                    ))}
                  </div>
                ) : (
                  <CueRow flow={flow} />
                )}
                {playing && (
                  <div className="daily-beats" aria-hidden="true">
                    {Array.from({ length: flow.meter }, (_, n) => (
                      <span
                        key={n}
                        className={(onBeat + flow.meter) % flow.meter === n ? 'on' : ''}
                      >
                        {n + 1}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
          {pitches ? (
            <Keyboard
              key={stage}
              range={[Math.min(...pitches), Math.max(...pitches)]}
              preview={flow.preview}
              selected={flow.hand.selected}
              play={(input) => {
                flow.key(input);
                update();
              }}
              guide={guide}
              caption={
                flow.preview
                  ? 'Preview · Unsaved'
                  : device.connectedInput?.name || 'MIDI keyboard'
              }
              fixed
              disabled
              connect={() => {}}
              noteLabelsOnly
              sharps={!etude?.flat}
            />
          ) : (
            <Instrument
              key={stage}
              bindings={songId && wide ? songKeys(songId) : undefined}
              preview={flow.preview}
              selected={flow.hand.selected}
              onKey={(input) => {
                flow.key(input);
                update();
              }}
              guide={guide}
              caption={
                flow.preview
                  ? 'Preview · Unsaved'
                  : device.connectedInput?.name || 'MIDI keyboard'
              }
            >
              {flow.preview && wide ? 'Tap keys or type the letters shown' : undefined}
            </Instrument>
          )}
          <div className="daily-footer">
            <div>
              {review ? (
                <button onClick={act(() => flow.skipReview())}>Skip prompt</button>
              ) : playing ? (
                <button onClick={act(() => flow.toggleBacking())}>
                  <Icon name={flow.muted ? 'mute' : 'sound'} />
                  {flow.muted ? 'Bring back piano' : 'Mute piano'}
                </button>
              ) : (
                <button
                  disabled={flow.feedback || flow.hearing}
                  onClick={act(() => flow.hear())}
                >
                  <Icon name="sound" />
                  {flow.hearing ? 'Listening…' : 'Hear it'}
                </button>
              )}
              {!review && !flow.creative && !flow.hints && (
                <button onClick={act(() => flow.toggleHints())}>Show keys</button>
              )}
              {!review && !flow.creative && (stage === 2 || playing || flow.hints) && (
                <details className="practice-tools" key={stage}>
                  <summary>More options</summary>
                  <div>
                    {stage === 2 && (
                      <button
                        aria-pressed={flow.notation}
                        onClick={act(() => flow.showStaff())}
                      >
                        <Icon name="song" />
                        {flow.notation ? 'Note names' : 'Show staff'}
                      </button>
                    )}
                    {!review && !flow.creative && flow.hints && (
                      <button
                        className="quiet"
                        aria-pressed={flow.hints}
                        onClick={act(() => flow.toggleHints())}
                      >
                        {flow.hints ? 'Hide keys' : 'Show keys'}
                      </button>
                    )}
                    {playing && etude && flow.bpm > 42 && (
                      <button className="quiet" onClick={act(() => flow.slowDown())}>
                        Slow down
                      </button>
                    )}
                    {playing && (
                      <button
                        className="quiet"
                        aria-pressed={flow.extended}
                        onClick={act(() => flow.toggleExtra())}
                      >
                        <Icon name="repeat" />
                        {flow.extended ? 'End loop' : 'Keep looping'}
                      </button>
                    )}
                  </div>
                </details>
              )}
            </div>
            <button className="advance-step" onClick={act(() => flow.next())}>
              {stage === 4
                ? 'See recap'
                : stage === 1 && flow.coach?.pick
                  ? 'Next · Your lesson'
                  : 'Next · ' + here.next}{' '}
              <Icon name="arrow" size={17} />
            </button>
          </div>
          {!review &&
            !flow.feedback &&
            !flow.hearing &&
            flow.hints &&
            (stage === 0 || stage === 2) &&
            flow.task !== 'recall' &&
            flow.cues.length > 0 && (
              <Guide
                id={'daily/' + (etude?.id ?? flow.focus) + '/' + stage}
                auto={false}
                preview={flow.preview}
                problem={
                  flow.hand.corrections
                    ? (slips(flow.cues, flow.hand.attacks, flow.hand.targets) ?? {
                        at: flow.hand.lastMiss,
                      })
                    : undefined
                }
                cue={
                  flow.hand.corrections
                    ? 'Pause the timer and work through that change.'
                    : 'Pause the timer and walk through these keys.'
                }
                before={() => flow.hand.suspend(performance.now())}
                after={() => flow.hand.resume(performance.now())}
                build={() => ({
                  title: title(flow),
                  why: coach(flow),
                  action: flow.piece.tip,
                  listen:
                    'Hum this pattern once. Listen for the change that needs the most time.',
                  apply:
                    'Play that change in the whole pattern and keep the beat steady.',
                  focus: flow.cursor || undefined,
                  notes: demonstration(flow.cues, flow.bpm),
                })}
              />
            )}
        </>
      )}
    </>
  );
}

function Live({
  minutes,
  total,
  preview,
  plan,
  resume,
}: {
  resume?: Step;
  minutes: Minutes;
  total: number;
  preview: boolean;
  plan: CoachPlan;
}) {
  const [flow] = useState(() => {
    const flow = new DailyFlow(
      minutes,
      plan.focus,
      preview,
      plan.gentle,
      plan.alternate,
      plan.recall,
      plan.assignment,
      plan.study,
      plan
    );
    flow.after = Math.max(0, total - minutes);
    return flow;
  });
  const teaching = useRef(false);
  const [guiding, setGuiding] = useState(false);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [, update] = useReducer((n) => n + 1, 0);
  const p = usePractice();
  useEffect(() => {
    let closed = false;
    let launched = false;
    let lastPaint = 0;
    const previous = audio.mode;
    const pause = () => {
      if (
        teaching.current ||
        flow.musicality ||
        flow.technique ||
        flow.assignment ||
        flow.study
      )
        return;
      if (flow.inLesson) return;
      flow.pause();
      update();
    };
    const hidden = () => {
      if (document.hidden) pause();
      else if (flow.inLesson) flow.lessonActivity(performance.now());
    };
    const stop = preview ? () => {} : midi.onDisconnect(pause);
    document.addEventListener('visibilitychange', hidden);
    function step(now: number) {
      if (closed || flow.done) return;
      if (
        teaching.current ||
        flow.musicality ||
        flow.technique ||
        flow.assignment ||
        flow.study
      ) {
        frame = requestAnimationFrame(step);
        return;
      }
      if (flow.inLesson && document.hidden) {
        flow.clock = now;
      } else flow.tick(now);
      if (
        flow.done ||
        (!flow.paused && now - lastPaint > (flow.inLesson ? 300 : 70)) ||
        !lastPaint ||
        (flow.paused && lastPaint !== -1)
      ) {
        lastPaint = flow.paused ? -1 : now;
        update();
      }
      frame = requestAnimationFrame(step);
    }
    let frame = requestAnimationFrame(async () => {
      launched = true;
      session.setMode('dry');
      try {
        if (!preview) await practice.startScheduled(minutes, true);
      } catch {
        if (!closed) setFailed(true);
        return;
      }
      if (closed) return;
      flow.begin(performance.now(), resume);
      if (document.hidden || (!preview && !midi.connectedInput)) flow.pause();
      setStarted(true);
      frame = requestAnimationFrame(step);
    });
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      stop();
      document.removeEventListener('visibilitychange', hidden);
      if (launched) {
        flow.close();
        session.panic();
        session.setMode(previous);
      }
    };
  }, [flow, minutes, preview, resume]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !started ||
        teaching.current ||
        flow.assignment ||
        flow.musicality ||
        flow.technique ||
        flow.study ||
        flow.inLesson ||
        flow.done ||
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      if (e.key === 'Escape') {
        if (!flow.paused) flow.pause();
        else if (flow.preview || midi.connectedInput) flow.resume(performance.now());
        update();
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [flow, started]);
  if (started && flow.musicality && !flow.paused)
    return (
      <div className="daily">
        <main>
          <Ribbon flow={flow} minutes={minutes} />
          <Classroom daily>
            <MusicalitySession
              lesson={flow.musicality}
              daily={{
                preview,
                write: practice.saveLesson,
                leave: (ms, saved) => {
                  flow.continueMusic(performance.now(), ms, !!saved);
                  update();
                },
              }}
            />
          </Classroom>
        </main>
      </div>
    );
  if (started && flow.technique && !flow.paused)
    return (
      <div className="daily">
        <main>
          <Ribbon flow={flow} minutes={minutes} />
          <Classroom daily>
            <TechniqueSession
              lesson={flow.technique}
              preview={preview}
              daily={practice.saveLesson}
              leave={(ms, rest) => {
                flow.continueTechnique(performance.now(), ms, rest);
                update();
              }}
            />
          </Classroom>
        </main>
      </div>
    );
  if (started && flow.study && !flow.paused) {
    return (
      <div className="daily">
        <main>
          <Ribbon flow={flow} minutes={minutes} />
          <Classroom daily>
            <Studio
              key={studyKey(flow.study.lesson, flow.study.index)}
              {...flow.study}
              daily={{
                preview,
                more:
                  flow.following &&
                  ((target, ms) => {
                    flow.nextStudy(ms, target);
                    update();
                  }),
                leave: (ms) => {
                  flow.continueAfterStudy(performance.now(), ms);
                  update();
                },
              }}
            />
          </Classroom>
        </main>
      </div>
    );
  }
  if (started && flow.assignment && !flow.paused) {
    return (
      <div className="daily">
        <main className="daily-song">
          {p.saveError && <p role="alert">Practice couldn’t be saved. {p.saveError}</p>}
          <Ribbon flow={flow} minutes={minutes} />
          <Classroom daily>
            <Training
              task={flow.assignment}
              preview={preview}
              stage={finale}
              bpm={flow.assignment.bpm}
              daily={(attempt, ms) => flow.recordSong(attempt, ms)}
              leave={() => {
                flow.continueDaily(performance.now());
                update();
              }}
            />
          </Classroom>
        </main>
      </div>
    );
  }
  return (
    <div className="daily">
      {!guiding && <Header flow={started ? flow : undefined} update={update} />}
      <main>
        {(failed || (!preview && p.saveError)) && (
          <p role="alert">
            Practice couldn’t be saved. {p.saveError} <a href="#/">Return home</a>
          </p>
        )}
        {!started ? (
          failed ? null : (
            <p role="status">Preparing your piano…</p>
          )
        ) : flow.done ? (
          <Recap flow={flow} />
        ) : (
          <Classroom
            daily
            onActive={(active) => {
              teaching.current = active;
              setGuiding(active);
              flow.resetPracticeClock(performance.now());
            }}
          >
            <PracticeView flow={flow} update={update} />
          </Classroom>
        )}
      </main>
    </div>
  );
}

export default function Daily({
  total: asked = 0,
  launch,
  routine,
}: {
  total?: number;
  launch: boolean;
  routine: boolean;
}) {
  const device = useMidiState();
  const sound = useAudioSession();
  const s = useProgressStore();
  const now = usePracticeTime();
  const [choice, pick] = useState<Track>();
  const day = planDay(
    { settings: s.settings, reps: s.recentReps, rows: s.sessions, now },
    { minutes: asked, choice, routine }
  );
  const { total, minutes, coach: plan, stage } = day;
  const long = day.mode === 'timed' && total > 10;
  const pieces = long
    ? longPlan(s.sessions, now, syllabus[stage]!.id, total - 10, s.pieces, s.settings)
    : [];
  const { gentle } = plan;
  // Something other than one of the four courses is today’s suggestion.
  const lead = plan.tune || plan.rehearsal;
  const [requested, setRequested] = useState<'preview' | 'midi' | null>(
    launch && day.mode === 'timed' ? 'midi' : null
  );
  const [active, setActive] = useState<{
    preview: boolean;
    minutes: Minutes;
    total: number;
    plan: CoachPlan;
    resume?: Step;
  }>();
  const ready =
    sound.status === 'ready' && (requested === 'preview' || !!device.connectedInput);
  useEffect(() => {
    if (!requested || !ready || active || day.mode !== 'timed') return;
    const frame = requestAnimationFrame(() =>
      setActive({
        preview: requested === 'preview',
        minutes,
        total,
        plan,
        resume: day.bookmark?.step,
      })
    );
    return () => cancelAnimationFrame(frame);
  }, [requested, ready, active, day.mode, minutes, total, plan, day.bookmark?.step]);
  if (active) return <Live {...active} />;
  function start(preview = false) {
    setRequested(preview ? 'preview' : 'midi');
    if (preview) void session.startSound();
    else void session.start();
  }
  if (launch && destination(day)) return <Launch day={day} />;
  if (day.mode !== 'timed')
    return (
      <div className="daily daily-landing">
        <Header />
        <TodayFocus day={day} now={now} />
      </div>
    );
  const opening = sound.status === 'starting';
  const waiting = requested === 'midi' && device.status === 'enabling';
  const noDevice =
    requested === 'midi' && device.status === 'ready' && !device.connectedInput;
  const problem = waiting || noDevice || !!(requested === 'midi' && device.error);
  const message =
    sound.error ||
    (waiting
      ? 'Allow MIDI access to use your keyboard.'
      : noDevice
        ? 'Plug in your USB keyboard to start automatically, or play on screen.'
        : problem
          ? 'MIDI is unavailable here. Try Chrome with your keyboard, or play on screen.'
          : null);
  const starting = !!requested && (opening || ready || waiting);
  return (
    <div className="daily daily-landing">
      <Header />
      <main>
        <section className="hero tonight">
          <div className="hero-content">
            <div className="date-line">
              <Icon name="moon" />
              {day.bookmark
                ? 'In progress'
                : (gentle ? 'Welcome back' : 'Today’s practice') + ' · ' + total + ' min'}
            </div>
            <h1>{day.title}</h1>
            <p role="status">
              {message ??
                (starting
                  ? 'Preparing your piano…'
                  : day.bookmark
                    ? day.detail
                    : firstMove(plan))}
            </p>
            <div className="hero-actions">
              {(!noDevice || sound.error) && (
                <button
                  className={
                    'action ' + (problem && !sound.error ? 'secondary' : 'primary')
                  }
                  disabled={starting}
                  onClick={() => start()}
                >
                  <Icon name="piano" />
                  {starting && !waiting
                    ? 'Starting…'
                    : waiting
                      ? 'Connecting…'
                      : problem || sound.error
                        ? 'Try again'
                        : device.connectedInput
                          ? day.action
                          : 'Connect & start'}
                </button>
              )}
              <button
                className={
                  'action ' + (problem && !sound.error ? 'primary' : 'secondary')
                }
                disabled={opening || !!(ready && requested)}
                onClick={() => start(true)}
              >
                Try on screen
              </button>
            </div>
            <small className="preview-note">
              Screen practice is a preview. Connect MIDI to save your playing.
            </small>
          </div>
        </section>
        {launch && !day.bookmark ? (
          <a
            className="text-link daily-edit"
            href={asked ? '#/daily?minutes=' + asked : '#/daily'}
          >
            <Icon name="sliders" size={16} /> Adjust today
          </a>
        ) : (
          <>
            <section className="daily-outline">
              <AdjustToday day={day} now={now} />
              {!day.bookmark && (
                <details className="session-overview">
                  <summary>
                    See the full session{pieces.length ? ' & pieces' : ''}
                  </summary>
                  {plan.pick && (
                    <div className="coach-pick">
                      <div className="coach-mark">
                        <Icon
                          name={
                            plan.tune
                              ? 'song'
                              : plan.rehearsal
                                ? 'piano'
                                : tracks[plan.pick.track].icon
                          }
                          size={24}
                        />
                      </div>
                      <div>
                        <small>
                          {(plan.tune ?? plan.pick).review
                            ? 'Due for review'
                            : 'Today’s focus'}{' '}
                          ·{' '}
                          {plan.tune
                            ? plan.tune.stagePiece
                              ? 'Stage piece'
                              : plan.tune.section
                                ? 'Set piece'
                                : 'Tune'
                            : plan.rehearsal
                              ? plan.rehearsal.kind === 'memory'
                                ? 'From memory'
                                : 'Practice loop'
                              : tracks[plan.pick.track].name}
                        </small>
                        <h3>
                          {plan.tune?.title ??
                            (plan.adaptation?.apply
                              ? plan.adaptation.work
                              : plan.pick.title)}
                        </h3>
                        <p>
                          {choice
                            ? 'Your choice for this session.'
                            : (plan.adaptation?.why ?? plan.pick.reason)}
                        </p>
                        {plan.place && !plan.tune && !plan.adaptation?.apply && (
                          <small>
                            Try it in {piece(plan.place.song).title} · Bar{' '}
                            {plan.place.bar}
                          </small>
                        )}
                      </div>
                      <details>
                        <summary>Change focus</summary>
                        <div className="coach-choices">
                          {choice && (
                            <button
                              onClick={(e) => {
                                pick(undefined);
                                e.currentTarget
                                  .closest('details')
                                  ?.removeAttribute('open');
                              }}
                            >
                              <Icon name="sparkle" />
                              <span>Coach’s suggestion</span>
                            </button>
                          )}
                          {plan.options.map((p) => (
                            <button
                              key={p.track}
                              aria-pressed={!lead && p.track === plan.pick?.track}
                              onClick={(e) => {
                                pick(p.track);
                                e.currentTarget
                                  .closest('details')
                                  ?.removeAttribute('open');
                              }}
                            >
                              <Icon name={tracks[p.track].icon} />
                              <span>
                                {tracks[p.track].name}
                                {!choice && !lead && p.track === plan.pick?.track
                                  ? ' · Suggested'
                                  : ''}
                                <small>{p.title}</small>
                              </span>
                              {!lead && p.track === plan.pick?.track && (
                                <Icon name="check" />
                              )}
                            </button>
                          ))}
                        </div>
                      </details>
                    </div>
                  )}
                  <Ribbon minutes={minutes} plan={plan} />
                  {pieces.length > 0 && (
                    <ol className="daily-pieces" aria-label="Then your pieces">
                      {pieces.map(({ pick, minutes }) => (
                        <li key={pick.id}>
                          <Icon name="song" size={18} />
                          <span>
                            <strong>{pick.title}</strong>
                            <small>{pick.reason}</small>
                          </span>
                          <small>{minutes} min</small>
                        </li>
                      ))}
                    </ol>
                  )}
                  <Why plan={plan} />
                </details>
              )}
            </section>
            <details className="coach-more">
              <summary>More ways to practise</summary>
              <div className="daily-options">
                <a href="#/path">Learning path</a>
                <a href="#/technique">Technique</a>
                <a href="#/musicality">Musicality</a>
                <a href="#/musicality?expression">Expressive mastery</a>
                <a href="#/musicianship">Advanced musicianship</a>
                <a href="#/artistry">Independent artistry</a>
                <a href="#/ensemble">Ensemble playing</a>
                <a href="#/live">Live performance</a>
                <a href="#/concert">Concert readiness</a>
                <a href="#/independence">Concert-level independence</a>
                <a href="#/songs">Repertoire</a>
                <a href="#/performance">Performance studio</a>
                <a href="#/reading">Sight-reading</a>
                <a href="#/ear">Ear training</a>
                <a href="#/theory">Music theory</a>
                <a href="#/improv">Improvisation</a>
                <a href="#/train">Scheduled drills</a>
                <a href="#/free">Choose drills</a>
                <a href="#/play">Free play</a>
              </div>
            </details>
          </>
        )}
      </main>
    </div>
  );
}
