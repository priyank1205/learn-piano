import { useState } from 'react';
import { store, useProgressStore } from '../store/index.ts';
import {
  mergeReport,
  outside,
  parseReport,
  profiles,
  reportFor,
  results,
  type Panel,
  type Report,
} from './pilot.ts';
import { download } from './review.ts';
import { targets, url, type ProgressPlan } from './plan.ts';

function Summary({ reports }: { reports: Report[] }) {
  const [group, select] = useState('');
  const [stage, choose] = useState('');
  const r = results(
    reports.filter(
      (p) => (!group || group === p.profile) && (!stage || Number(stage) === p.stage)
    )
  );
  return (
    <div className="proof-box">
      <h2>What changed in a week?</h2>
      <div className="fit-actions">
        <select
          aria-label="Filter by starting experience"
          value={group}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All starting levels</option>
          {Object.entries(profiles).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by stage"
          value={stage}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All stages</option>
          {targets.map((t, i) => (
            <option key={t.key} value={i}>
              Stage {i + 1}
            </option>
          ))}
        </select>
      </div>
      <p>
        {r.n} starting reports · {r.week} returned on days 7–10 · {r.returned - r.week}{' '}
        late · {r.n - r.returned} waiting
      </p>
      {!!r.week && (
        <>
          <small>
            {r.week - r.matched - r.self} MIDI pairs excluded for timing or setup changes.{' '}
            {r.other} players had outside practice or didn’t specify.
          </small>
          <h3>Matched MIDI · {r.matched} pairs</h3>
          {r.matched > 0 && (
            <p>
              Median change in percentage points · notes {r.notes} · on time {r.pulse}
            </p>
          )}
          <p>
            Remembered without the score · {r.cold.yes} of {r.cold.n} MIDI checks ·{' '}
            {r.reported.yes} of {r.reported.n} self-reviews. Skipped and warmed-up tries
            are left out.
          </p>
          {r.readers > 0 ? (
            <p>
              Fresh reading · {r.readers} pairs · median accuracy change of {r.fresh}{' '}
              percentage points. Difficulty varies.
            </p>
          ) : (
            <p>No paired sight-reading papers yet.</p>
          )}
          <h3>Independent opinions</h3>
          <p>
            {r.later} of {r.heard} listeners preferred the later take. {r.teachers} pairs
            had a teacher review.
          </p>
          <p>
            Teacher and app agreed on {r.agree} of {r.marks} rated takes. App more lenient
            on {r.lenient} · stricter on {r.strict}. Uncertain marks excluded.
          </p>
          <h3>Practice estimates</h3>
          <p>
            {r.sessions
              ? r.sessions +
                ' daily sessions · ' +
                r.planned +
                ' min planned · ' +
                r.actual +
                ' active min logged'
              : 'No timed daily sessions between checks.'}
          </p>
        </>
      )}
      <small>
        Descriptive results only. Reports and reviewer roles are self-submitted. A change
        could reflect familiarity, outside lessons or who came back.
      </small>
    </div>
  );
}
function Coordinator({ reports }: { reports: Report[] }) {
  const [busy, wait] = useState(false);
  const [message, say] = useState('');
  async function update(files: File[], remove?: string) {
    wait(true);
    try {
      let next = reports.filter((r) => r.id !== remove);
      let changed = 0;
      for (const file of files) {
        const r = file.size <= 4096 ? parseReport(await file.text()) : undefined;
        if (!r) continue;
        const merged = mergeReport(next, r);
        if (next !== merged) changed++;
        next = merged;
      }
      if (remove || changed)
        await store.writeSettings({
          validation: { ...store.settings.validation, reports: next },
        });
      say(
        remove
          ? 'Report removed.'
          : changed +
              ' added or updated · ' +
              (files.length - changed) +
              ' duplicate, conflicting or invalid.'
      );
    } catch {
      say('Couldn’t update these reports. Check your files and try again.');
    } finally {
      wait(false);
    }
  }
  return (
    <section className="proof-stack">
      <div className="proof-box">
        <h2>Collect reports</h2>
        <p>
          Import only with permission. Use one browser profile per player. Import starting
          files first, then their updates. The same ID counts once.
        </p>
        <label>
          Add local reports{' '}
          <input
            disabled={busy}
            type="file"
            multiple
            accept=".json,application/json"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              if (files.length) void update(files);
            }}
          />
        </label>
        <small>
          Stored in this browser and its backups. Keep copies private. Delete source files
          and older backups separately if someone withdraws.
        </small>
        {message && <p role="status">{message}</p>}
      </div>
      {reports.length > 0 && (
        <>
          <Summary reports={reports} />
          <details className="fit-fold">
            <summary>Manage {reports.length} reports</summary>
            <div className="proof-stack">
              {reports.map((r) => (
                <div className="proof-row" key={r.id}>
                  <span>
                    {r.id.slice(0, 8)} · {profiles[r.profile]} · Stage {r.stage + 1} ·{' '}
                    {r.follow ? 'Returned' : 'Start only'}
                  </span>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          'Remove this report from the group on this device?'
                        )
                      )
                        void update([], r.id);
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </details>
        </>
      )}
    </section>
  );
}
export default function Pilot({ plan, now }: { plan: ProgressPlan; now: number }) {
  const s = useProgressStore();
  const state = s.settings.validation;
  const panel = state?.panel;
  const [host, toggle] = useState(false);
  const [profile, pick] = useState<Panel['profile'] | ''>('');
  const [other, note] = useState<keyof typeof outside>('unknown');
  const [consent, allow] = useState(false);
  const [busy, wait] = useState(false);
  const [message, say] = useState('');
  const stage = panel?.stage ?? plan.stage;
  const method = panel?.method ?? plan.method;
  const report = reportFor(
    panel ?? { id: '', profile: profile || 'beginner', stage, method },
    s.settings,
    s.sessions,
    now,
    other
  );
  async function save() {
    if (!report || !consent || (!profile && !panel)) return;
    wait(true);
    try {
      const participant = panel ?? {
        id: crypto.randomUUID(),
        stage,
        method,
        profile: report.profile,
      };
      const data = JSON.stringify({ ...report, ...participant }, null, 2);
      if (!parseReport(data)) throw new Error();
      if (!panel)
        await store.writeSettings({ validation: { ...state, panel: participant } });
      download(
        data,
        'application/json',
        'piano-' +
          participant.id.slice(0, 8) +
          (report.follow ? '-return' : '-start') +
          '.json'
      );
      say('File prepared. Send it yourself to the organiser you agreed with.');
      allow(false);
    } catch {
      say('Couldn’t prepare the report. Check local storage and try again.');
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div>
        <span className="date-line">Optional · Group study</span>
        <h1>Try the course together</h1>
      </div>
      <div className="proof-options">
        {[false, true].map((v) => (
          <button key={String(v)} aria-pressed={v === host} onClick={() => toggle(v)}>
            {v ? 'Organise a group' : 'Take part'}
          </button>
        ))}
      </div>
      {host ? (
        <Coordinator reports={state?.reports ?? []} />
      ) : (
        <>
          <section className="proof-box">
            <h2>
              {!report
                ? 'Start with one check'
                : report.follow
                  ? 'Your first follow-up'
                  : 'Your starting report'}
            </h2>
            <p>
              Stage {stage + 1} · {targets[stage]!.work.title} ·{' '}
              {method === 'midi' ? 'MIDI' : 'Self-review'}
            </p>
            <p>
              Save a starting file. Practise as usual and return in 7–10 days on the same
              setup. Try a fresh reading paper on each check day if you have MIDI.{' '}
              {method === 'midi'
                ? 'Ask a teacher to compare the takes, then export again.'
                : 'Export again after the second self-review.'}
            </p>
            <a href={url(stage, method)} className="text-link">
              {report ? 'Open this check' : 'Go to my starting check'} →
            </a>
            {report && (
              <>
                {panel ? (
                  <small>
                    Player {panel.id.slice(0, 8)} · {profiles[panel.profile]}
                  </small>
                ) : (
                  <>
                    <label>
                      Starting experience{' '}
                      <select
                        value={profile}
                        onChange={(e) => pick(e.target.value as Panel['profile'])}
                      >
                        <option value="">Choose one</option>
                        {Object.entries(profiles).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                    <small>
                      Your first export fixes your player ID, experience, stage and input
                      for this study.
                    </small>
                  </>
                )}
                {report.follow && (
                  <label>
                    Between checks{' '}
                    <select
                      value={other}
                      onChange={(e) => note(e.target.value as keyof typeof outside)}
                    >
                      {Object.entries(outside).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <p>
                  The file includes a random ID, experience, stage, results, practice
                  totals and any listener ratings. It leaves out names, dates, recordings
                  and written comments.
                </p>
                <label>
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => allow(e.target.checked)}
                  />{' '}
                  I agree to include these results and have permission for any listener
                  ratings.
                </label>
                <button
                  className="primary"
                  disabled={!consent || busy || (!panel && !profile)}
                  onClick={() => void save()}
                >
                  Download {report.follow ? 'updated' : 'starting'} report
                </button>
                {message && <p role="status">{message}</p>}
              </>
            )}
          </section>
          <small>
            Nothing is sent automatically. Ask the organiser to remove your report by
            player ID if you change your mind.
          </small>
        </>
      )}
    </>
  );
}
