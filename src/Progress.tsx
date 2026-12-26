/**
 * The progress screen: what the store now knows.
 *
 * The layout is an argument about priority. **Sessions per week is first and
 * largest**, because CLAUDE.md says it is the only metric that matters in weeks
 * 1 and 2, and architecture.md section 9.6 attaches a decision to it: five or
 * more means the design is holding, three or fewer means shrink the session
 * rather than tune anything. A number that drives a decision should not be
 * three panels down from a mastery chart.
 *
 * Mastery comes second and is deliberately undramatic. It is the only currency
 * the design allows (CLAUDE.md: "Gamification is the skill tree. Do not add XP,
 * badges, or streak layers on top of it"), so there is no streak counter here,
 * no total-reps trophy and no deficit. Section 6: "The generator never displays
 * a deficit, owed backlog, or broken anything."
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { startToday } from './daily/start.ts';
import {
  counts,
  downloadBackup,
  readBackupFile,
  store,
  useProgressStore,
  type WeekSummary,
} from './store/index.ts';
import type { NodeProgress } from './schedule/index.ts';
import { itemById, planSession } from './drills/index.ts';
import Icon from './Icon.tsx';
import Journey from './journey/Journey.tsx';
import { deckFluencyOf, nodeName } from './tree.ts';

const pct = (v: number) => `${Math.round(v * 100)}%`;

const dateLabel = (ts: number) =>
  new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

function bytes(n: number | null): string {
  if (n === null) return '-';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Said to the person who played them, not to the person who wrote the spec.
 * The thresholds are architecture.md section 9.6's and are unchanged; what
 * changed is that the section number is no longer part of the sentence.
 */
const VERDICT_TEXT: Record<string, string> = {
  holding: 'You’ve practised at least five times this week.',
  watch: 'Four sessions this week. A short review is a good way to finish the week.',
  failing: 'Short on time? A three-minute practice counts too.',
  unknown:
    'Your week starts on Monday. A completed phrase or graded answer counts as a session.',
};

/** The headline. Everything else on this screen is subordinate to it. */
function AdherencePanel() {
  const s = useProgressStore();
  // Not memoised: it is a pass over one row per session, and the input is the
  // clock as much as the data, so there is no honest dependency to key on.
  const report = s.adherence();
  const week = report.thisWeek;

  return (
    <div className="panel weekly-summary">
      <h2>This week</h2>
      <div className="counters">
        <div>
          <span className="num holding">{week?.sessions ?? 0}</span>
          <span className="lbl">sessions</span>
        </div>
        <div>
          <span className="num">{week?.days ?? 0}</span>
          <span className="lbl">days played</span>
        </div>
        <div>
          <span className="num">{Math.round(week?.minutes ?? 0)}</span>
          <span className="lbl">minutes</span>
        </div>
        <div>
          <span className="num">
            {report.meanPerWeek === null ? '-' : report.meanPerWeek.toFixed(1)}
          </span>
          <span
            className="lbl"
            title="Sessions per week over the last four completed weeks"
          >
            weekly average
          </span>
        </div>
      </div>

      <p className="note muted">{VERDICT_TEXT[report.verdict]}</p>

      {report.daysSinceLast !== null && report.daysSinceLast > 0 && (
        <p className="note muted">
          Last session {report.daysSinceLast} day{report.daysSinceLast === 1 ? '' : 's'}{' '}
          ago. {returnNote(s.returnModeNow())}
        </p>
      )}

      {report.weeks.length > 1 && (
        <div className="table-scroll">
          <WeekTable weeks={report.weeks.slice(0, 8)} />
        </div>
      )}
    </div>
  );
}

function returnNote(mode: string): string {
  if (mode === 're-entry') {
    return 'Your next session is a short review of familiar exercises.';
  }
  if (mode === 'gentle') {
    return 'Your next session starts gently with familiar exercises.';
  }
  return '';
}

function WeekTable({ weeks }: { weeks: readonly WeekSummary[] }) {
  return (
    <table className="cc-table">
      <thead>
        <tr>
          <th>week of</th>
          <th>sessions</th>
          <th>days</th>
          <th>min</th>
          <th>reps</th>
          <th>accuracy</th>
        </tr>
      </thead>
      <tbody>
        {weeks.map((w) => (
          <tr key={w.weekStart}>
            <td className="strong">{dateLabel(w.weekStart)}</td>
            <td className={w.sessions >= 5 ? 'ok' : w.sessions <= 3 ? 'miss' : undefined}>
              {w.sessions}
            </td>
            <td>{w.days}</td>
            <td>{Math.round(w.minutes)}</td>
            <td>{w.reps}</td>
            <td>{w.reps === 0 ? '-' : pct(w.accuracy)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What the scheduler would serve if a session started right now. */
function SchedulerPanel({ plan }: { plan: ReturnType<typeof planSession> }) {
  const { planner, budget, active } = plan;
  const due = planner.dueCount;
  return (
    <div className="panel">
      <h2>Scheduled drills</h2>
      <div className="counters">
        <div>
          <span className="num">{due}</span>
          <span className="lbl">due now</span>
        </div>
        <div>
          <span className="num">{planner.availableNew}</span>
          <span className="lbl">new</span>
        </div>
        <div>
          <span className="num">{budget}</span>
          <span className="lbl">minutes</span>
        </div>
      </div>
      <p className="note muted">
        {active.length > 0 && active.map((p) => nodeName(p.nodeId)).join(' · ')}
      </p>
      <a className="text-link" href="#/train">
        Practise <Icon name="arrow" size={16} />
      </a>
    </div>
  );
}

function MasteryPanel({ progress }: { progress: ReadonlyMap<string, NodeProgress> }) {
  const rows = useMemo(
    () =>
      [...progress.values()]
        .filter(
          (p) => p.drillable || p.node.isV1 === true || p.missingRequires.length > 0
        )
        .sort((a, b) => {
          const order = ['learning', 'unlocked', 'complete', 'locked'];
          const d = order.indexOf(a.lifecycle) - order.indexOf(b.lifecycle);
          return d !== 0 ? d : b.mastery - a.mastery;
        }),
    [progress]
  );

  return (
    <div className="panel wide">
      <h2>
        Skill tree
        <span className="h2-note">Select an active skill to practise it</span>
      </h2>
      <div className="table-scroll">
        <table className="cc-table">
          <thead>
            <tr>
              <th>skill</th>
              <th>state</th>
              <th>mastery</th>
              <th>automatic</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const note = nodeNote(p);
              return (
                <tr key={p.nodeId}>
                  {/* The note sits under the name rather than in a column of
                      its own: it is a sentence among numbers, and a fifth
                      column of sentences pushes the table past the panel. */}
                  <td className="node-cell">
                    {p.drillable && p.lifecycle !== 'locked' ? (
                      <a href={'#/free?deck=' + p.nodeId}>{p.node.name}</a>
                    ) : (
                      <span className="strong">{p.node.name}</span>
                    )}
                    {note && <span className="node-note">{note}</span>}
                  </td>
                  <td className={`life ${p.lifecycle}`}>
                    {p.lifecycle}
                    {p.decayed && <span className="flag">decayed</span>}
                  </td>
                  <td>
                    <span className="progress">
                      <span style={{ width: pct(p.mastery) }} />
                    </span>{' '}
                    {p.mastered}/{p.itemCount}
                  </td>
                  {/* The automatic share is a `deckFluency` statistic: the share
                      of items answered under the 1.2s band. A timed run has no
                      latency to be under it, so showing 0% there would read as
                      failure rather than as the wrong question. */}
                  <td>
                    {p.measurable && p.drillable && deckFluencyOf(p.nodeId) !== null
                      ? pct(p.automaticShare)
                      : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="note muted">
        Mastery combines accuracy and response time over repeated attempts. Timed drills
        count clean passes. Ear training uses a rolling window of recent answers.
      </p>
    </div>
  );
}

function nodeNote(p: NodeProgress): string {
  if (p.missingRequires.length > 0) return 'Needs a ' + p.missingRequires.join(', ');
  if (!p.measurable) return 'Grading is unavailable for this skill.';
  if (!p.drillable) return 'Drill unavailable';
  if (p.blockedBy.length > 0) return `Requires ${p.blockedBy.map(nodeName).join(', ')}`;
  if (p.bypassedDeps.length > 0) {
    return `${p.bypassedDeps.map(nodeName).join(', ')} has no drill yet, so it is not gating`;
  }
  // An ear deck is judged over a rolling window rather than per item, so its
  // mastery bar alone does not say whether it is finishing. Show the window.
  if (p.window !== null && p.window.reps > 0) {
    const median =
      p.window.medianMs === null ? '-' : `${Math.round(p.window.medianMs)}ms`;
    return `last ${p.window.reps}: ${pct(p.window.accuracy)}, median ${median}`;
  }
  return '';
}

/** Suspended leeches. Surfaced once, never re-served silently (section 9). */
function LeechPanel() {
  const s = useProgressStore();
  const leeches = s.leeches();
  if (leeches.length === 0) return null;

  return (
    <div className="panel">
      <h2>
        Needs a different approach
        <span className="h2-note">suspended from the queue</span>
      </h2>
      <ul className="rep-list">
        {leeches.map((state) => (
          <li key={state.itemId}>
            <span className="rep-item">
              {itemById(state.itemId)?.label ?? state.itemId}
            </span>
            <span className="muted">{state.lapses} lapses</span>
            <button onClick={() => void store.reviveItem(state.itemId)}>put back</button>
          </li>
        ))}
      </ul>
      <p className="note muted">
        Try these slowly or one hand at a time before adding them back to practice.
      </p>
    </div>
  );
}

function StoragePanel() {
  const s = useProgressStore();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  const doExport = useCallback(async () => {
    const backup = await store.exportBackup();
    downloadBackup(backup);
    await store.writeSettings({ lastBackupAt: Date.now() });
    setMessage(
      `Exported ${backup.repLog.length} reps and ${backup.sessionLog.length} sessions.`
    );
  }, []);

  const doImport = useCallback(async (file: File) => {
    try {
      const backup = await readBackupFile(file);
      const ok = window.confirm(
        `Import ${backup.repLog.length} reps and ${backup.sessionLog.length} sessions from ${file.name}?\n\n` +
          `This REPLACES everything currently stored. Export first if you are not sure.`
      );
      if (!ok) return;
      await store.importBackup(backup);
      setMessage('Imported. Everything was replaced.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  }, []);

  return (
    <div className="panel storage">
      <h2>Local data & backups</h2>
      <div className="readout">
        <span>persisted</span>
        <span className={s.storage?.persisted ? 'ok' : 'warn'}>
          {s.storage?.persisted ? 'yes' : 'not granted'}
        </span>
        <span>used</span>
        <span className="mono">{bytes(s.storage?.usageBytes ?? null)}</span>
        <span>reps kept</span>
        <span className="mono">{s.recentReps.length} in memory</span>
        <span>items tracked</span>
        <span className="mono">{s.itemState.size}</span>
      </div>

      {!s.storage?.persisted && (
        <p className="note warn-note">
          Chrome has not granted persistent storage, so this data can be evicted under
          disk pressure. It usually grants it after the site has been used a few times.
          Export a backup in the meantime.
        </p>
      )}

      {s.backupOverdue() && (
        <p className="note warn-note">
          Back up your progress this week. The only copy is in this browser.
        </p>
      )}

      <div className="toolbar">
        <button className="primary" onClick={() => void doExport()}>
          Export JSON
        </button>
        <button onClick={() => fileInput.current?.click()}>Import</button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void doImport(file);
          }}
        />
        <button
          onClick={() => {
            void store.rebuildItemState().then((n) => setMessage(`Rebuilt ${n} items.`));
          }}
          title="Replay the rep log to regenerate every item's scheduling state."
        >
          Rebuild from log
        </button>
      </div>
      {message && <p className="note muted">{message}</p>}
    </div>
  );
}

export default function ProgressScreen() {
  const s = useProgressStore();

  useEffect(() => {
    void store.load();
  }, []);

  const plan = planSession();
  const lastDaily = s.sessions.findLast((row) => row.daily && counts(row));
  if (s.status === 'error') {
    return (
      <div className="screen">
        <div className="banner err">
          <div>
            <strong>The store did not open.</strong> {s.error}
          </div>
        </div>
      </div>
    );
  }

  if (s.status !== 'ready') {
    return (
      <div className="screen">
        <p className="muted">Opening the store...</p>
      </div>
    );
  }

  return (
    <div className="screen journey">
      <div className="section-head">
        <h1 className="page-title">Journey</h1>
        <a
          className="text-link"
          href={s.settings.firstSession?.profile ? '#/fingerprint' : '#/first'}
        >
          {s.settings.firstSession?.profile
            ? 'Musical fingerprint'
            : s.settings.firstSession?.draft
              ? 'Resume first session'
              : 'Find my starting point'}{' '}
          <Icon name="arrow" />
        </a>
      </div>
      <Journey progress={plan.progress} />
      <LeechPanel />
      <details className="journey-more">
        <summary>Practice history & skill details</summary>
        <div className="journey-overview">
          <AdherencePanel />
          <SchedulerPanel plan={plan} />
        </div>
        {lastDaily?.daily && (
          <section className="panel">
            <div className="section-head">
              <h2>Last practice · {lastDaily.daily.focus}</h2>
              <a href="#/daily?start" onClick={() => startToday()} className="text-link">
                Practise <Icon name="arrow" />
              </a>
            </div>
            <p className="note">{lastDaily.daily.takeaway}</p>
            <p className="note muted">Next time · {lastDaily.daily.next}</p>
          </section>
        )}
        <MasteryPanel progress={plan.progress} />
      </details>
      <details className="journey-more">
        <summary>Local data & backups</summary>
        <StoragePanel />
      </details>
      <details className="footnote">
        <summary>What gets saved</summary>
        <p className="note muted">
          Your first and latest completed takes stay in this browser as notes and timing.
          They’re included in JSON backups along with sessions, graded answers, settings
          and recent MIDI events. On-screen previews are never saved.
        </p>
      </details>
    </div>
  );
}
