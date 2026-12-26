import { useState } from 'react';
import { home, pages, rooms, stageUrl, type Room } from './course.ts';
import { assessment, type Reading } from './cues.ts';
import {
  advice,
  clear,
  outcomes,
  settings,
  type Chapter,
  type Mode,
  type Note,
  type Task,
} from './plan.ts';
import { update } from './save.ts';
import Cue from './Cue.tsx';
import Parts from './Parts.tsx';
import Report from './Report.tsx';
import Track from './Track.tsx';
import { Recordings } from '../musicality/AtPiano.tsx';

function History({ notes }: { notes: Note[] }) {
  if (!notes.length) return null;
  return (
    <details className="mu-info">
      <summary>Rehearsal notes · {notes.length}</summary>
      {notes.map((n) => (
        <div className="mu-note" key={n.ts}>
          <small>
            {new Date(n.ts).toLocaleDateString(undefined, { dateStyle: 'medium' })} ·{' '}
            {settings[n.mode]}
          </small>
          <b>
            {n.work} ·{' '}
            {clear(n) ? (n.mode === 'live' ? 'Together' : 'Prepared') : 'Refine'}
          </b>
          {n.plan && <p>{n.plan}</p>}
          <small>
            You · {outcomes[n.result]}{' '}
            {n.response && ' / Partner · ' + outcomes[n.response]}
          </small>
          {n.words && <p>{n.words}</p>}
          {n.cue && (
            <small>
              Visual drill · {assessment(n.cue).hits}/{n.cue.offsets.length} cues ·{' '}
              {n.cue.input} · {n.cue.pace}
            </small>
          )}
        </div>
      ))}
    </details>
  );
}
function Recap({
  n,
  c,
  task,
  again,
}: {
  n: Note;
  c: Chapter;
  task?: Task;
  again: () => void;
}) {
  const success = clear(n);
  const t = task?.t;
  const title = !success
    ? 'One thing to refine'
    : t
      ? n.mode === 'live'
        ? 'You played it together'
        : 'Ready to try together'
      : c.done
        ? 'Two performance days together'
        : 'One performance in the room';
  const next =
    c.next ??
    (c.ready && !c.done && !c.waiting
      ? { href: stageUrl(c.room), t: { title: rooms[c.room].final } }
      : undefined);
  return (
    <>
      <section className="mu-panel en-hero">
        <span className="mu-label">Saved · {n.work}</span>
        <h2>{title}</h2>
        {n.words && (
          <blockquote>
            {n.response ? 'Partner · ' : ''}
            {n.words}
          </blockquote>
        )}
        <p>
          {success && !t
            ? c.done
              ? 'Use a different piece to see how well the same cues travel.'
              : 'Bring this work back on another day. ' + rooms[c.room].challenge
            : advice(n, t)}
        </p>
        <div className="mu-row">
          {!success ? (
            <button className="primary" onClick={again}>
              Try one change
            </button>
          ) : (
            next &&
            next.t !== t && (
              <a className="action primary" href={next.href}>
                {next.t.title} →
              </a>
            )
          )}
          <a className="action" href={home + '?room=' + c.room}>
            Finish for today
          </a>
        </div>
      </section>
      {success && t && n.mode !== 'live' && (
        <button className="mu-apply" onClick={again}>
          Rehearse this with a partner →
        </button>
      )}
      <History notes={task?.history ?? c.concerts} />
    </>
  );
}
function Setup({ room }: { room: Room }) {
  return (
    <details className="mu-info">
      <summary>Set up the room · {rooms[room].cast}</summary>
      <p>{rooms[room].seat}</p>
    </details>
  );
}

function Walkthrough({ room }: { room: Room }) {
  const [index, change] = useState(0);
  const steps = rooms[room].rehearse;
  const [title, body] = steps[index]!;
  return (
    <details className="mu-info">
      <summary>Rehearse together · Three short checks</summary>
      <div className="mu-stack en-check">
        <span className="mu-label">
          {index + 1} of {steps.length}
        </span>
        <h3>{title}</h3>
        <p>{body}</p>
        <div className="mu-row">
          {index > 0 && <button onClick={() => change(index - 1)}>Previous</button>}
          {index < steps.length - 1 ? (
            <button onClick={() => change(index + 1)}>Next check →</button>
          ) : (
            <small>Ready for an uninterrupted run.</small>
          )}
        </div>
      </div>
    </details>
  );
}
type Step = 'cue' | 'play' | 'run' | 'review' | 'saved';
export default function Rehearsal({
  c,
  task,
  refresh,
  direct,
  solo,
}: {
  c: Chapter;
  task?: Task;
  refresh: (n: number) => void;
  direct: boolean;
  solo?: boolean;
}) {
  const { room } = c;
  const role = rooms[room];
  const t = task?.t;
  const [step, change] = useState<Step>(t && !direct ? 'cue' : 'play');
  const previous = task?.retry ? task.last : undefined;
  const draft = t ? previous : (c.pair[0] ?? c.concerts[0]);
  const [mode, choose] = useState<Mode>(
    !t || direct ? 'live' : solo ? 'alone' : (previous?.mode ?? 'alone')
  );
  const [cue, keep] = useState<Reading>();
  const [custom, own] = useState(!t || !!previous?.plan);
  const [title, name] = useState(draft?.plan ? draft.work : '');
  const [plan, describe] = useState(draft?.plan ?? '');
  const [recorded, played] = useState(false);
  const [busy, record] = useState(false);
  const [saved, save] = useState<Note>();
  const work = t && !custom ? pages[t.page] : title.trim();
  const go = (value: Step) => {
    change(value);
    window.scrollTo(0, 0);
  };
  const notes = task?.history ?? c.concerts;
  const href = home + '?room=' + room;
  const isLive = mode === 'live';
  const question =
    custom && t ? 'Did your agreed cue work in this passage?' : (t?.test ?? role.ask);
  const ready =
    !!work && (!custom || !!plan.trim()) && !busy && (mode !== 'recording' || recorded);
  const recap = saved && step === 'saved' && (
    <Recap
      n={saved}
      c={c}
      task={task}
      again={() => {
        if (clear(saved)) choose('live');
        keep(undefined);
        go('play');
      }}
    />
  );
  if (!recap && !t && (!c.ready || c.waiting))
    return (
      <>
        <section className="mu-panel en-hero">
          <span className="mu-label">{role.cast} · Complete work</span>
          <h2>{role.final}</h2>
          <p>
            {c.waiting
              ? 'Come back on a different day with ' + c.pair[0]!.work + '.'
              : 'Prepare all four studies first. You can do these on your own or with other players.'}
          </p>
          {c.next ? (
            <a className="action primary" href={c.next.href}>
              {c.next.t.title} →
            </a>
          ) : (
            <a className="action" href={href}>
              Back to studies
            </a>
          )}
        </section>
        <History notes={notes} />
      </>
    );
  if (step === 'run')
    return (
      <section className="mu-panel en-hero">
        <span className="mu-label">{role.cast} · One continuous run</span>
        <h1>{work}</h1>
        <blockquote>{plan}</blockquote>
        <p>
          Make eye contact, take the first cue and play to the end. If you lose your
          place, listen for the agreed landmark and rejoin there.
        </p>
        <div className="mu-row">
          <button className="primary" onClick={() => go('review')}>
            We performed the whole work →
          </button>
          <button onClick={() => go('play')}>Change the plan</button>
        </div>
      </section>
    );
  return (
    <>
      {recap || (
        <div className="mu-stack">
          <span className="mu-label">
            {role.name} ·{' '}
            {t
              ? 'Study ' + (c.tasks.indexOf(task!) + 1) + ' of 4'
              : 'Live performance · ' + Math.min(2, c.pair.length) + ' of 2 days'}
          </span>
          <h1>{t?.title ?? role.final}</h1>
          <ol className="mu-road">
            {([...(t ? ['cue', 'play'] : ['play', 'run']), 'review'] as Step[]).map(
              (s, i) => (
                <li
                  key={s}
                  aria-current={s === step ? 'step' : undefined}
                  data-past={
                    (s === 'cue' && step !== 'cue') ||
                    ((s === 'play' || s === 'run') && step === 'review')
                  }
                >
                  {i + 1} ·{' '}
                  {s === 'cue'
                    ? 'Watch'
                    : s === 'play'
                      ? t
                        ? 'Play'
                        : 'Prepare'
                      : s === 'run'
                        ? 'Perform'
                        : 'Reflect'}
                </li>
              )
            )}
          </ol>
        </div>
      )}
      {step === 'cue' && t && (
        <>
          {task?.retry && (
            <p className="en-tip">Your next change · {advice(task.last!, t)}</p>
          )}
          <Cue
            initial={cue}
            study={t}
            proceed={(r) => {
              keep(r);
              go('play');
            }}
          />
          <History notes={notes} />
        </>
      )}
      {step === 'play' && (
        <>
          {t ? (
            <div
              className="mu-row en-mode"
              role="group"
              aria-label="How are you practising?"
            >
              {(Object.keys(settings) as Mode[]).map((v) => (
                <button
                  key={v}
                  disabled={busy}
                  aria-pressed={mode === v}
                  onClick={() => choose(v)}
                >
                  {settings[v]}
                </button>
              ))}
            </div>
          ) : (
            <Setup room={room} />
          )}
          {t && isLive && <Setup room={room} />}
          {!t && <Walkthrough room={room} />}
          {saved && !clear(saved) && (
            <p className="en-tip">Try first · {advice(saved, t)}</p>
          )}
          <section className="mu-panel en-job">
            <span className="mu-label">
              {isLive
                ? role.cast
                : mode === 'recording'
                  ? 'Follow their take'
                  : 'Prepare on your own'}
            </span>
            <h3>{t?.focus ?? 'Decide on one cue before you begin.'}</h3>
            {t ? (
              <div className="en-parts">
                <div>
                  <b>You · {t.lead} part</b>
                  <p>{t.you}</p>
                </div>
                <div>
                  <b>
                    {isLive
                      ? role.partner
                      : mode === 'recording'
                        ? 'Listen for their part'
                        : 'Sing or trace the other line'}
                  </b>
                  <p>{t.them}</p>
                </div>
              </div>
            ) : (
              <>
                <p>{role.challenge}</p>
                <small>
                  Use your own complete score. Invite a musician who played with you to
                  respond after the run. Two clear days on the same work complete this
                  check.
                </small>
              </>
            )}
            {t && mode === 'alone' && (
              <small>
                Point to the cue in the other part. Hum it or count through the rests
                while you play yours.
              </small>
            )}
            {t && (
              <details className="en-help">
                <summary>If you get stuck</summary>
                <p>{t.repair}</p>
              </details>
            )}
          </section>
          {t && (
            <label className="en-confirm">
              <input
                type="checkbox"
                checked={custom}
                onChange={(e) => own(e.target.checked)}
              />
              Use my own score for this exercise
            </label>
          )}
          {custom && (
            <section className="mu-panel">
              {t && (
                <p>
                  Find a similar moment in your own parts. Adapt the cue above to that
                  passage.
                </p>
              )}
              <label className="mu-stack">
                Piece or movement
                <input
                  type="text"
                  value={title}
                  onChange={(e) => name(e.target.value)}
                  maxLength={96}
                  placeholder="Title of your work"
                />
              </label>
              <label className="mu-stack">
                Our cue and where to meet
                <input
                  type="text"
                  maxLength={180}
                  value={plan}
                  onChange={(e) => describe(e.target.value)}
                  placeholder="At letter B, watch the bow lift…"
                />
              </label>
              {!t && c.pair[0] && (
                <small>
                  Previous work · {c.pair[0].work}. Use the same title for day two. A new
                  title starts a separate pair.
                </small>
              )}
            </section>
          )}
        </>
      )}
      {mode === 'recording' && (
        <Track ready={played} busy={record} paused={step !== 'play'} />
      )}
      {step === 'play' && (
        <>
          {!custom && t && <Parts t={t} />}
          <div className="mu-panel en-proceed">
            <b>{question}</b>
            <div className="mu-row">
              <button
                disabled={!ready}
                className="primary"
                onClick={() => go(t ? 'review' : 'run')}
              >
                {t ? 'I played my part' : 'Begin the performance'} →
              </button>
              {t && (
                <button disabled={busy} className="text-link" onClick={() => go('cue')}>
                  Back to cue drill
                </button>
              )}
            </div>
            {custom && (!work || !plan.trim()) && (
              <small>Enter the title and your cue to continue.</small>
            )}
            {mode === 'recording' && !recorded && (
              <small>Play your recording to continue.</small>
            )}
          </div>
          {isLive && (
            <details
              className="mu-info"
              onToggle={(e) => {
                if (busy) e.currentTarget.open = true;
              }}
            >
              <summary>Listen back together · optional</summary>
              <p>
                Ask everyone before recording. Compare short excerpts and download any
                audio you want to keep before leaving this step.
              </p>
              <Recordings stopModel={() => {}} busy={record} />
            </details>
          )}
          <History notes={notes} />
        </>
      )}
      {step === 'review' && (
        <Report
          room={room}
          mode={mode}
          concert={!t}
          question={question}
          back={() => go(t ? 'play' : 'run')}
          save={async (response) => {
            const note: Note = {
              ...response,
              room,
              study: t?.id,
              work,
              ts: Date.now(),
              mode,
              cue,
              plan: custom ? plan.trim() : undefined,
            };
            await update({ room }, note);
            save(note);
            refresh(note.ts);
            go('saved');
          }}
        />
      )}
    </>
  );
}
