import { useEffect, useRef, useState } from 'react';
import ConnectButton from '../ConnectButton.tsx';
import { midi, useMidiState, type NormalizedEvent } from '../midi.ts';
import type { Score } from '../reading/music.ts';
import type { Skill } from './course.ts';
import { clue, compare, observe, type Profile } from './observe.ts';

export function Measurements({ profiles, skill }: { profiles: Profile[]; skill: Skill }) {
  const [a, b] = profiles;
  const comparison = a && b && compare(a, b, skill);
  return (
    <div className="mu-stack">
      {profiles.map((p, i) => (
        <div className="ex-signal" key={i}>
          <small>
            {i ? 'B' : 'A'} · {p.count} written attacks matched
          </small>
          {p.spread !== undefined && (
            <div className="ex-levels" aria-label="Median MIDI velocity in each bar">
              {p.bars.map((s) => (
                <div key={s.bar}>
                  <small>Bar {s.bar}</small>
                  <div>
                    <i style={{ width: ((s.level ?? 0) / 127) * 100 + '%' }} />
                  </div>
                  <small>{s.level}</small>
                </div>
              ))}
            </div>
          )}
          <p>{clue(p, skill)}</p>
        </div>
      ))}
      {comparison && <b>{comparison}</b>}
    </div>
  );
}
export default function Sensors({
  score,
  skill,
  single,
  profiles,
  save,
  busy,
  blocked,
}: {
  score: Score;
  skill: Skill;
  single: boolean;
  profiles: Profile[];
  save: (profiles: Profile[]) => void;
  busy: (v: boolean) => void;
  blocked: boolean;
}) {
  const keyboard = useMidiState();
  const [live, setLive] = useState(false);
  const [issue, fail] = useState('');
  const port = useRef<string>(undefined);
  const events = useRef<NormalizedEvent[]>([]);
  const release = useRef<() => void>(() => {});
  function start() {
    if (blocked || live) return;
    events.current = [];
    fail('');
    const off = midi.subscribe((e) => events.current.push(e));
    const end = () => {
      release.current();
      busy(false);
      setLive(false);
    };
    const interrupt = () => {
      end();
      fail('Take interrupted. Start again when you’re ready.');
    };
    const hide = () => {
      if (document.hidden) interrupt();
    };
    const disconnect = midi.onDisconnect(interrupt);
    document.addEventListener('visibilitychange', hide);
    const timer = window.setTimeout(interrupt, 90000);
    release.current = () => {
      off();
      disconnect();
      document.removeEventListener('visibilitychange', hide);
      window.clearTimeout(timer);
    };
    busy(true);
    setLive(true);
  }
  useEffect(() => () => release.current(), []);
  function finish() {
    release.current();
    busy(false);
    setLive(false);
    const result = observe(score, events.current);
    events.current = [];
    if ('issue' in result) {
      fail(result.issue);
      return;
    }
    if (profiles.length && result.port !== port.current) {
      fail('Use the same MIDI input for both readings.');
      return;
    }
    port.current = result.port;
    save([...profiles, result.profile]);
  }
  return (
    <div className="mu-stack">
      <p>
        Use your piano’s own sound. Play the score as written, then release keys and pedal
        before stopping. Up to 90 seconds.
      </p>
      <Measurements profiles={profiles} skill={skill} />
      <div className="mu-row">
        {live ? (
          <button className="primary" onClick={finish}>
            Stop and check
          </button>
        ) : (
          profiles.length < (single ? 1 : 2) &&
          (!keyboard.connectedInput ? (
            <ConnectButton />
          ) : (
            <button disabled={blocked} onClick={start}>
              Measure {profiles.length ? 'B' : 'A'}
            </button>
          ))
        )}
        {!live && profiles.length > 0 && (
          <button
            onClick={() => {
              save(profiles.slice(0, -1));
              fail('');
            }}
          >
            Remove last
          </button>
        )}
      </div>
      {issue && <p role="status">{issue}</p>}
      <small>
        Only the measurements are kept. MIDI velocity describes key attacks. It can’t rate
        tone, emotion or pedal depth.
      </small>
    </div>
  );
}
