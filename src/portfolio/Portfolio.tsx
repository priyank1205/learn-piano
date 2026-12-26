import { compactScore } from '../keyboard/range.ts';
import { completeScore, findWork, workUrl } from '../recital/programmes.ts';
import { workPlan } from '../recital/plan.ts';
import { diplomaProject } from '../diploma/plan.ts';
import { projectFor as musicProject } from '../musicality/course.ts';
import { projectFor } from '../technique/course.ts';
import { artProject } from '../musicality/interpretation.ts';
import { useMemo, useState } from 'react';
import { store, useProgressStore } from '../store/index.ts';
import Icon from '../Icon.tsx';
import { useScore } from '../song/editions/useScore.ts';
import { artwork, isSong } from '../song/catalog.ts';
import { barUrl, dailyPlace } from '../song/skills/progress.ts';
import { barLabel } from '../song/course/music.ts';
import { isCourse } from '../song/course/plan.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import Player from './Player.tsx';
import Recorder, { type Setup, type Recording } from './Recorder.tsx';
import { keepRecording } from './save.ts';
import { recordingProject, matchesAttempt } from '../musicianship/applications.ts';
import { changeSince, coach } from './coach.ts';
import {
  archive,
  earlier,
  baseline,
  entry,
  dateLabel,
  canSlice,
  defaultTempo,
  firstBar,
  material,
  type Entry,
} from './model.ts';
import type { Selection, Feedback, PortfolioState } from './capture.ts';
import './portfolio.css';
import { getSelection, trainingUrl } from '../performance/plan.ts';
import Touch from '../performance/Touch.tsx';
import { focusFor, selectionKey } from './focus.ts';

function setupFor(s: Selection, e?: Entry): Setup {
  return {
    selection: s,
    bpm: e?.bpm ?? defaultTempo(s),
    timed: e?.timed ?? false,
    guides: e?.recital ? false : (e?.take.assisted ?? true),
    recital: e?.recital,
  };
}
export default function Portfolio({ query }: { query: URLSearchParams }) {
  const { settings, sessions } = useProgressStore();
  const now = usePracticeTime();
  const saved = useMemo(() => archive(settings, sessions), [sessions, settings]);
  const song = query.get('piece');
  const requested = query.get('take');
  const scoped = isSong(song)
    ? saved.filter(
        (e) =>
          e.selection?.song === song &&
          e.selection?.full === (isCourse(song) && query.get('edition') !== 'easy')
      )
    : saved;
  const place = dailyPlace(settings, sessions, now);
  const initial = firstBar(isSong(song) ? song : (place?.song ?? 'fur-elise'));
  const selection = query.has('record') ? getSelection(query, initial) : initial;
  const recital =
    query.get('recital') === 'audience'
      ? 'audience'
      : query.has('recital')
        ? 'private'
        : undefined;
  if (query.get('edition') === 'easy') selection.full = false;
  if (
    !query.has('record') &&
    place?.song === selection.song &&
    place.full === selection.full
  ) {
    selection.from = selection.to = place.bar;
    selection.part = place.side ?? 'right';
    selection.compact = place.compact;
  }
  if (selection.full)
    selection.compact = query.has('edition')
      ? query.get('edition') !== 'written'
      : compactScore(settings, selection.compact);
  useScore(selection.song, selection.full);
  if (!material(selection).steps.length) selection.part = 'together';
  const brief = recordingProject(
    settings.musicianship?.applications,
    query,
    selection,
    now
  );
  const diploma = diplomaProject(query);
  const concert = findWork(query.get('programme'));
  const project =
    diploma ??
    artProject(query.get('artistry'), compactScore(settings)) ??
    musicProject(query.get('musicality'), compactScore(settings)) ??
    projectFor(query.get('technique'));
  const [setup, record] = useState<Setup | undefined>(() => {
    if (concert && query.has('record'))
      return {
        ...setupFor(completeScore(concert, selection.compact)),
        guides: false,
        timed: true,
        bpm: concert.target,
        recital: recital ?? 'private',
      };
    if (diploma)
      return query.has('record')
        ? {
            ...setupFor(diploma.selection),
            guides: false,
            timed: false,
            recital: recital ?? 'private',
          }
        : undefined;
    if (project) return setupFor(project.selection);
    if (!query.has('record')) return;
    if (brief)
      return { ...setupFor(selection), recital: 'private', timed: false, guides: false };
    const match = saved.find(
      (t) => t.id === query.get('match') && t.group === selectionKey(selection)
    );
    if (match && !recital) return setupFor(selection, match);
    return { ...setupFor(selection), recital, timed: !!recital, guides: !recital };
  });
  const [draft, review] = useState<Recording>();
  const [passage, rejoin] = useState<Setup>();
  const [picked, select] = useState<string>();
  const [saving, wait] = useState(false);
  const [error, fail] = useState('');
  const current = draft
    ? entry(draft.performance)
    : (saved.find((e) => e.id === (picked ?? requested)) ?? scoped[0]);
  useScore(current?.selection?.song, current?.selection?.full);
  const all = draft ? [current!, ...saved.filter((e) => e.id !== current!.id)] : saved;
  const state = settings.portfolio ?? {};
  function open(id?: string) {
    review(undefined);
    record(undefined);
    select(id);
    fail('');
    window.scrollTo(0, 0);
  }
  async function keep() {
    if (!draft || saving) return;
    wait(true);
    fail('');
    try {
      await keepRecording(draft);
      if (brief && matchesAttempt(brief, draft.performance, Date.now())) {
        location.replace(
          brief.href + '&recording=' + encodeURIComponent(draft.performance.id)
        );
        return;
      }
      open(draft.performance.id);
    } catch {
      fail('Couldn’t save. Your recording is still here. Try again.');
    } finally {
      wait(false);
    }
  }
  async function update(patch: PortfolioState) {
    wait(true);
    fail('');
    try {
      await store.writeSettings({ portfolio: { ...store.settings.portfolio, ...patch } });
      return true;
    } catch {
      fail('Couldn’t save your changes. Try again.');
      return false;
    } finally {
      wait(false);
    }
  }
  function start(config: Setup, parent?: Setup) {
    rejoin(parent);
    record(config);
    review(undefined);
    fail('');
    window.scrollTo(0, 0);
  }
  if (setup || !current)
    return (
      <section className="pf">
        {!current && requested && !setup && (
          <p>The requested take isn’t in this browser.</p>
        )}
        <Recorder
          brief={brief}
          project={project}
          concert={concert}
          initial={setup ?? setupFor(selection)}
          first={!saved.length}
          back={saved.length ? () => open(current?.id ?? saved[0]?.id) : undefined}
          done={(r) => {
            if (passage) {
              const p = passage.selection,
                s = r.performance.selection;
              if (
                p.song !== s.song ||
                p.part !== s.part ||
                p.full !== s.full ||
                p.compact !== s.compact ||
                s.from !== s.to ||
                s.from < p.from ||
                s.to > p.to
              )
                rejoin(undefined);
            }
            review(r);
            record(undefined);
            window.scrollTo(0, 0);
          }}
        />
      </section>
    );
  const matched =
    concert &&
    !draft &&
    workPlan(concert, settings, sessions, Math.max(now, current.ts)).takes.some(
      (t) => t.id === current.id
    );
  const starred = state.stars?.includes(current.id) ?? false;
  const notes = state.notes ?? [];
  return (
    <section className="pf">
      <div className="pf-row pf-between">
        {draft ? (
          <span className="pf-label">Listen before saving</span>
        ) : (
          <a
            href={concert ? workUrl(concert) : (project?.back ?? '#/journey')}
            className="text-link"
          >
            <Icon name="previous" size={15} />
            {concert
              ? 'My performance'
              : project
                ? diploma
                  ? 'Diploma studio'
                  : project.back.startsWith('#/musicality')
                    ? 'Musicality'
                    : 'Technique'
                : 'Journey'}
          </a>
        )}
        {!draft && (
          <div className="pf-row">
            <a
              href="#take-history"
              onClick={(event) => {
                event.preventDefault();
                document.getElementById('take-history')?.focus();
              }}
            >
              History · {saved.length}
            </a>
            <button
              onClick={() =>
                start(
                  setupFor(
                    current.selection ?? selection,
                    current.selection && !current.recital ? current : undefined
                  )
                )
              }
            >
              <i className="pf-dot" />
              {current.kind === 'technique' || current.kind === 'musicality'
                ? 'Record a piece'
                : 'Record'}
            </button>
          </div>
        )}
      </div>
      {requested && !picked && !draft && !saved.some((e) => e.id === requested) && (
        <p role="status">That take is unavailable. Showing your latest recording.</p>
      )}
      <section
        className="pf-banner"
        style={current.selection ? artwork(current.selection.song) : undefined}
      >
        <div>
          <small className="pf-label">
            {draft ? 'New take' : 'Performance portfolio'} ·{' '}
            {current.source === 'screen' ? 'Screen' : 'MIDI'}
          </small>
          <h1>{current.title}</h1>
          <span>{current.subtitle}</span>
        </div>
        {!draft && (
          <button
            disabled={saving}
            aria-pressed={starred}
            onClick={() =>
              void update({
                stars: starred
                  ? state.stars!.filter((id) => id !== current.id)
                  : [...(state.stars ?? []), current.id],
              })
            }
          >
            <span aria-hidden="true">{starred ? '★' : '☆'}</span>
            Favourite
          </button>
        )}
      </section>
      {draft && (
        <div className="pf-row pf-between pf-keep">
          <span>
            {current.source === 'screen'
              ? 'Only in your portfolio · No MIDI credit'
              : 'Saved locally when you keep it'}
          </span>
          <div className="pf-row">
            <button className="primary" disabled={saving} onClick={() => void keep()}>
              <Icon name="check" size={17} />
              {saving
                ? 'Saving…'
                : brief && current.source === 'midi'
                  ? 'Keep & return to project'
                  : 'Keep take'}
            </button>
            <button
              disabled={saving}
              onClick={() => start(setupFor(current.selection!, current), passage)}
            >
              Discard & retry
            </button>
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {concert && !draft && (
        <div className="pf-panel">
          {matched ? (
            <a
              className="action primary"
              href={workUrl(concert) + '&take=' + encodeURIComponent(current.id)}
            >
              Review this performance <Icon name="arrow" size={16} />
            </a>
          ) : (
            <p>
              For a programme review, keep a complete MIDI recital with the click. You can
              also play live at your piano.
            </p>
          )}
          {!matched && (
            <a className="text-link" href={workUrl(concert)}>
              My performance
            </a>
          )}
        </div>
      )}
      {!draft && current.recital && current.selection && (
        <a className="text-link" href={'#/live?piece=' + current.selection.song}>
          Live performance preparation →
        </a>
      )}
      <Review
        key={current.id}
        current={current}
        choices={earlier(all, current)}
        notes={notes}
        draft={!!draft}
        start={start}
        passage={passage}
        saving={saving}
        write={(next) => update({ notes: next })}
      />
      {!draft && (
        <History
          items={saved}
          stars={state.stars ?? []}
          current={current}
          select={(id) => {
            rejoin(undefined);
            open(id);
          }}
        />
      )}
      <details className="pf-about">
        <summary>What gets saved?</summary>
        <p>
          Musicality versions, saved technique checks, song performances, daily phrases
          and improvisations appear here automatically. In this recorder you decide what
          to keep. Back up from Journey to move your recordings and comments.
        </p>
        <p>
          Playback uses the piano sound with your note order, timing and holds. Musicality
          versions also apply your chosen sound settings. The app checks timing only with
          the beat on. Ask a listener about phrasing, tone and expression.
        </p>
        <a className="text-link" href="#/journey">
          Journey & backups <Icon name="arrow" size={14} />
        </a>
      </details>
    </section>
  );
}

type ReviewProps = {
  current: Entry;
  choices: Entry[];
  notes: Feedback[];
  draft: boolean;
  start: (config: Setup, parent?: Setup) => void;
  passage?: Setup;
  saving: boolean;
  write: (next: Feedback[]) => Promise<boolean>;
};
function Review({
  current,
  choices,
  notes,
  draft,
  start,
  passage,
  saving,
  write,
}: ReviewProps) {
  const [compare, pick] = useState(() => baseline(choices, current)?.id ?? '');
  const [bar, zoom] = useState<number>();
  const before = choices.find((e) => e.id === compare);
  const tip = coach(current, choices, notes);
  const { fault } = focusFor(current, choices, notes);
  const s = current.selection;
  const bars = s ? Array.from({ length: s.to - s.from + 1 }, (_, i) => s.from + i) : [];
  const sliceable = canSlice(current) && bars.length > 1;
  const compareSlice =
    !bar || !before || (canSlice(before) && before.trace!.bars.includes(bar));
  const active = bar && current.trace?.bars.includes(bar) ? bar : undefined;
  function focus(n: number) {
    zoom(n);
    document.getElementById('listen-panel')?.scrollIntoView({ block: 'nearest' });
  }
  const hideGuides =
    current.take.assisted && !tip.note && !tip.bar && !current.take.corrections;
  const playable = (n: number) => sliceable && current.trace?.bars.includes(n);
  function practise(n?: number) {
    if (!s) return;
    const config = setupFor(n ? { ...s, from: n, to: n } : s, current);
    if (n) {
      config.recital = undefined;
      config.guides = !tip.slowerBeat;
      config.timed = !!tip.slowerBeat;
      if (tip.slowerBeat) config.bpm = tip.slowerBeat;
    }
    start(config, n && s.from !== s.to ? setupFor(s, current) : passage);
  }
  return (
    <>
      <section id="listen-panel" className="pf-panel">
        <div className="pf-row pf-between">
          <h3>{before ? 'Hear what changed' : 'Listen back'}</h3>
          <div className="pf-row pf-controls">
            {!!choices.length && (
              <label>
                Compare
                <select
                  aria-label="Compare with earlier take"
                  value={compare}
                  onChange={(e) => pick(e.target.value)}
                >
                  <option value="">Selected only</option>
                  {choices.map((t, i) => (
                    <option key={t.id} value={t.id}>
                      {i === 0
                        ? 'Previous · '
                        : i === choices.length - 1
                          ? 'First · '
                          : ''}
                      {dateLabel(t.ts)}
                      {t.timed ? ' · ' + t.bpm + ' bpm' : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {sliceable && (
              <select
                aria-label="Listen to passage"
                value={active ?? ''}
                onChange={(e) => zoom(Number(e.target.value) || undefined)}
              >
                <option value="">Full take</option>
                {bars.map((n) => (
                  <option key={n} value={n} disabled={!playable(n)}>
                    Bar {n}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
        <Player
          key={compare + '/' + active}
          current={current}
          before={compareSlice ? before : undefined}
          bar={active}
        />
        {!compareSlice ? (
          <p>
            Only the selected take has a recording for this bar. Choose Full take to
            compare.
          </p>
        ) : before ? (
          <p className="pf-change">{changeSince(before, current, active)}</p>
        ) : (
          !choices.length && (
            <p className="pf-help">
              Record the same passage again on{' '}
              {current.source === 'midi' ? 'MIDI' : 'screen'} to hear both takes side by
              side.
            </p>
          )
        )}
      </section>
      {s && <Touch current={current} />}
      <section className="pf-next">
        <small className="pf-label">
          <Icon name="sparkle" size={16} />
          One thing to work on
        </small>
        <h3>{tip.heading}</h3>
        <p>
          {tip.observation} {tip.action}
        </p>
        <div className="pf-row">
          {!draft && s && (
            <a
              className="action"
              href={
                trainingUrl(
                  s,
                  current.recital && !current.timed
                    ? 'recover'
                    : fault || tip.bar
                      ? 'repair'
                      : 'memory',
                  current.id
                ) +
                (tip.bar ? '&bar=' + tip.bar : '') +
                (fault && !tip.note ? '&step=' + fault.step : '')
              }
            >
              {current.recital && !current.timed
                ? 'Practise recovery'
                : fault || tip.bar
                  ? 'Loop the tricky change'
                  : 'Try from memory'}
            </a>
          )}
          {!draft && s && <a href={trainingUrl(s, 'sound', current.id)}>Expression</a>}
          {!draft && passage && (
            <button disabled={saving} onClick={() => start(passage)}>
              Retake {barLabel(passage.selection).toLowerCase()}
            </button>
          )}
          {!draft && s && hideGuides && (
            <button
              className="primary"
              disabled={saving}
              onClick={() => start({ ...setupFor(s, current), guides: false }, passage)}
            >
              Try without guides <Icon name="arrow" size={16} />
            </button>
          )}
          {!draft && s && (
            <button
              disabled={saving}
              className={hideGuides ? undefined : 'primary'}
              onClick={() => practise(tip.bar)}
            >
              {tip.bar ? 'Practise bar ' + tip.bar : 'Record again'}{' '}
              {!hideGuides && <Icon name="arrow" size={16} />}
            </button>
          )}
          {tip.bar && playable(tip.bar) && (
            <button aria-pressed={active === tip.bar} onClick={() => focus(tip.bar!)}>
              Isolate bar {tip.bar}
            </button>
          )}
          {!draft && s && tip.bar && s.from !== s.to && (
            <button onClick={() => practise()}>Retake passage</button>
          )}
          {!draft && s && (
            <a
              className="text-link"
              href={barUrl({
                song: s.song,
                full: s.full,
                compact: s.compact,
                bar: tip.bar ?? bar ?? s.from,
                side: s.part === 'together' ? undefined : s.part,
              })}
            >
              Open in Songs <Icon name="arrow" size={14} />
            </a>
          )}
          {current.url && (
            <a className="action" href={current.url}>
              Practise again <Icon name="arrow" size={15} />
            </a>
          )}
          {tip.note && !draft && (
            <button
              disabled={saving}
              onClick={() =>
                void write(
                  notes.map((n) => (n.id === tip.note!.id ? { ...n, done: true } : n))
                )
              }
            >
              Mark done
            </button>
          )}
        </div>
      </section>
      {!draft && (
        <Notes
          current={current}
          all={notes}
          saving={saving}
          write={write}
          bars={bars}
          active={active}
          focus={focus}
          priority={tip.note?.id}
        />
      )}
    </>
  );
}

function Notes({
  current,
  all,
  saving,
  write,
  bars,
  active,
  focus,
  priority,
}: {
  priority?: string;
  current: Entry;
  all: Feedback[];
  saving: boolean;
  write: ReviewProps['write'];
  bars: number[];
  active?: number;
  focus: (bar: number) => void;
}) {
  const [form, edit] = useState<Feedback>();
  const notes = all.filter((n) => n.entry === current.id);
  const [error, fail] = useState(false);
  async function save() {
    if (!form || !form.text.trim()) return;
    const fresh = { ...form, text: form.text.trim() };
    const ok = await write([fresh, ...all.filter((n) => n.id !== fresh.id)]);
    fail(!ok);
    if (ok) edit(undefined);
  }
  function add() {
    const ts = Date.now();
    edit({
      ts,
      id: 'note-' + ts,
      source: 'self',
      entry: current.id,
      text: '',
      next: true,
      bar: active ?? (bars.length === 1 ? bars[0] : undefined),
    });
  }
  return (
    <section className="pf-panel pf-notes">
      <div className="pf-row pf-between">
        <h3>Feedback {notes.length ? '· ' + notes.length : ''}</h3>
        {!form && <button onClick={add}>+ Add a note</button>}
      </div>
      {!notes.length && !form && (
        <p>What stood out? Keep a thought from you, a teacher or a listener.</p>
      )}
      {form && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="pf-row">
            <label>
              From
              <select
                value={form.source}
                onChange={(e) =>
                  edit({ ...form, source: e.target.value as Feedback['source'] })
                }
              >
                <option value="self">Me</option>
                <option value="teacher">Teacher</option>
                <option value="listener">Listener</option>
              </select>
            </label>
            {!!bars.length && (
              <label>
                Where
                <select
                  value={form.bar ?? ''}
                  onChange={(e) =>
                    edit({ ...form, bar: Number(e.target.value) || undefined })
                  }
                >
                  <option value="">Whole take</option>
                  {bars.map((n) => (
                    <option key={n} value={n}>
                      Bar {n}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <textarea
            autoFocus
            aria-label="Feedback note"
            maxLength={500}
            value={form.text}
            placeholder="What should you keep or try next?"
            onChange={(e) => edit({ ...form, text: e.target.value })}
          />
          <label className="pf-check">
            <input
              type="checkbox"
              checked={form.next && !form.done}
              onChange={(e) => edit({ ...form, next: e.target.checked, done: false })}
            />
            Make this my next focus
          </label>
          <div className="pf-row">
            <button
              className="primary"
              type="submit"
              disabled={saving || !form.text.trim()}
            >
              Save note
            </button>
            <button type="button" disabled={saving} onClick={() => edit(undefined)}>
              Cancel
            </button>
            {error && <span role="alert">Couldn’t save. Please try again.</span>}
          </div>
        </form>
      )}
      {notes.map((n) => (
        <div key={n.id} className="pf-note">
          <small>
            {n.source === 'self'
              ? 'Me'
              : n.source === 'listener'
                ? 'Listener'
                : 'Teacher'}{' '}
            · {n.bar ? 'Bar ' + n.bar : 'Whole take'}
            {n.done ? ' · Done' : n.next ? ' · Focus' : ''}
          </small>
          <p>{n.text}</p>
          <div className="pf-row">
            {n.id !== priority &&
              n.bar &&
              canSlice(current) &&
              current.trace!.bars.includes(n.bar) &&
              bars.length > 1 && (
                <button onClick={() => focus(n.bar!)}>Isolate bar {n.bar}</button>
              )}
            {!form && (
              <button disabled={saving} onClick={() => edit(n)}>
                Edit
              </button>
            )}
            {!form && n.id !== priority && n.next && (
              <button
                disabled={saving}
                onClick={() =>
                  void write(
                    all.map((t) => (t.id === n.id ? { ...t, done: !t.done } : t))
                  )
                }
              >
                {n.done ? 'Reopen' : 'Mark done'}
              </button>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

function History({
  items,
  current,
  stars,
  select,
}: {
  items: Entry[];
  current: Entry;
  stars: string[];
  select: (id: string) => void;
}) {
  const [filter, show] = useState('all');
  const [limit, more] = useState(6);
  const titles = [...new Set(items.map((t) => t.title))];
  const visible = items.filter(
    (t) =>
      filter === 'all' || (filter === 'stars' ? stars.includes(t.id) : filter === t.title)
  );
  return (
    <section className="pf-panel pf-history">
      <div className="pf-row pf-between">
        <h3 id="take-history" tabIndex={-1}>
          Take history
        </h3>
        <select
          value={filter}
          aria-label="Filter take history"
          onChange={(e) => {
            show(e.target.value);
            more(6);
          }}
        >
          <option value="all">All recordings · {items.length}</option>
          <option value="stars">Favourites · {stars.length}</option>
          {titles.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {!visible.length && <p>Choose Favourite on a recording to keep it close.</p>}
      {visible.slice(0, limit).map((t) => (
        <button
          key={t.id}
          className="pf-entry"
          aria-pressed={t.id === current.id}
          onClick={() => select(t.id)}
        >
          {t.selection ? (
            <img alt="" src={'/' + t.selection.song + '.svg'} />
          ) : (
            <Icon name="waveform" />
          )}
          <span>
            <b>
              {stars.includes(t.id) ? '★ ' : ''}
              {t.title}
            </b>
            <small>{t.subtitle}</small>
          </span>
          <span>
            <small>{dateLabel(t.ts)}</small>
            <small>
              {t.source === 'screen' ? 'Screen' : 'MIDI'} ·{' '}
              {t.timed || t.kind === 'improv' ? t.bpm + ' bpm' : 'Own pace'}
            </small>
          </span>
          <Icon name={t.id === current.id ? 'check' : 'next'} size={17} />
        </button>
      ))}
      {visible.length > limit && (
        <button onClick={() => more(limit + 10)}>Show more</button>
      )}
    </section>
  );
}
