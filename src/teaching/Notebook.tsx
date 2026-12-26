import { useState } from 'react';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { store, useProgressStore } from '../store/index.ts';
import { currentVisit, handsOff } from '../daily/schedule.ts';
import Repair from './Repair.tsx';
import { checkUrl, outcomeName, playable, type Check } from './returns.ts';
import { concerns, exercise } from './diagnosis.ts';

function Open({ check, finish }: { check: Check; finish: () => void }) {
  // Preserve the original example when the new attempt replaces its record.
  const [original] = useState(check);
  return (
    <Repair initial={original.spot} recheck={original} preview={false} close={finish} />
  );
}
export default function Notebook({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const now = usePracticeTime();
  const [error, fail] = useState(false);
  const checks = s.settings.teaching?.checks ?? [];
  const id = Number(query.get('check'));
  const check = checks.find((c) => c.created === id);
  const visit = currentVisit(s.settings.coach, now);
  const finish = () => {
    location.hash = visit?.task.area === 'coaching' ? '#/daily' : '#/teacher';
  };
  async function forget(c: Check) {
    const prefs = store.settings.teaching;
    try {
      await store.writeSettings({
        teaching: {
          ...prefs,
          checks: prefs?.checks?.filter((r) => r.created !== c.created),
        },
      });
    } catch {
      fail(true);
    }
  }
  if (s.status !== 'ready')
    return (
      <p role="status">
        {s.status === 'error'
          ? 'Couldn’t load your practice notes.'
          : 'Loading practice notes…'}
      </p>
    );
  if (check && playable(check, s.settings) && !handsOff(s.settings, s.sessions, now)) {
    return <Open key={id} check={check} finish={finish} />;
  }
  return (
    <section className="teach repair">
      <div className="teach-top">
        <h1>Practice notes</h1>
        <a href="#/journey" className="text-link">
          Journey →
        </a>
      </div>
      <p>Short checks from your lessons. Practise brings back one at a time.</p>
      {check &&
        (!playable(check, s.settings) ? (
          <a className="text-link" href="#/piano">
            This example needs 88 keys. Check your piano →
          </a>
        ) : (
          <p>Rest your hands today. The example will be here later.</p>
        ))}
      {error && <p role="alert">Couldn’t update your notes. Try again.</p>}
      {!checks.length && (
        <p>
          Choose Guide me in a lesson, then “I’m stuck here”. MIDI practice saves the spot
          here.
        </p>
      )}
      {checks.map((c) => (
        <div className="repair-card" key={c.created}>
          <div className="date-line">
            {concerns[c.spot.kind]} · {c.spot.label}
          </div>
          <strong>{c.spot.title}</strong>
          <small>
            Last exercise · {exercise(c.spot, c.strategy).title} · {c.tries}{' '}
            {c.tries === 1 ? 'try' : 'tries'}
          </small>
          <p>
            {outcomeName[c.outcome]}
            {c.due
              ? now >= c.due
                ? ' · Ready to revisit'
                : ' · From ' + new Date(c.due).toLocaleDateString()
              : ''}
          </p>
          <div className="teach-controls">
            {playable(c, s.settings) ? (
              <a className="action primary" href={checkUrl(c)}>
                Revisit →
              </a>
            ) : (
              <a className="text-link" href="#/piano">
                88 keys needed →
              </a>
            )}
            <button className="quiet" onClick={() => void forget(c)}>
              Forget this check
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
