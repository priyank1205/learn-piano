import { useEffect, useRef, useState } from 'react';
import Icon from '../Icon.tsx';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { useMidiState } from '../midi.ts';
import { useProgressStore } from '../store/index.ts';
import PieceSpot from './PieceSpot.tsx';
import { nameOf } from './open.ts';
import { pieceUrl } from './pieces/index.ts';
import type { PieceId } from './plan.ts';
import { stageOf, UPPER, syllabusStages } from './stages.ts';
import { longPlan } from './today.ts';
import '../daily/daily.css';

/** The second half of a longer session: a few pieces, one after another. */
export default function Long({ minutes }: { minutes: number }) {
  const s = useProgressStore();
  const now = usePracticeTime();
  const device = useMidiState();
  const [preview, setPreview] = useState(!device.connectedInput);
  const visitRef = useRef<string | undefined>(undefined);
  // Decided once, so finishing a section doesn’t reshuffle the rest.
  const [blocks] = useState(() => {
    const at = Math.max(UPPER, stageOf(s.settings, s.sessions, now));
    const { stage } = syllabusStages.find((x) => x.number === at)!;
    return longPlan(s.sessions, now, stage.id, minutes, s.pieces, s.settings);
  });
  const [at, go] = useState(0);
  const [since, start] = useState(now);
  const block = blocks[at];
  const spent = Math.max(0, Math.round((now - since) / 60000));
  const next = blocks[at + 1];
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [at]);
  function on() {
    go(at + 1);
    start(Date.now());
  }
  if (!block)
    return (
      <div className="reading piece">
        <div className="read-head">
          <h1>{blocks.length ? 'That’s your practice done' : 'Nothing waiting here'}</h1>
        </div>
        <p>
          {blocks.length
            ? 'Let your hands rest. What you worked on settles while you sleep.'
            : 'Every set piece in this stage is passed. Carry on with its lessons.'}
        </p>
        {blocks.length > 0 && (
          <ul className="piece-list">
            {blocks.map(({ pick }) => (
              <li key={pick.id}>
                <a href={pieceUrl(pick.id, undefined, pick.diploma)}>
                  <i data-hard={0} />
                  <span>
                    <strong>{pick.title}</strong>
                    <small>{nameOf(pick.id as PieceId).composer}</small>
                  </span>
                  <span />
                  <Icon name="arrow" size={16} />
                </a>
              </li>
            ))}
          </ul>
        )}
        <a className="action primary piece-done" href={blocks.length ? '#/' : '#/path'}>
          {blocks.length ? 'Finish for today' : 'Your path'}{' '}
          <Icon name="arrow" size={16} />
        </a>
      </div>
    );
  return (
    <>
      <div className="coach-bridge">
        <span>
          <Icon name="song" />
          {blocks.length > 1 ? at + 1 + ' of ' + blocks.length + ' · ' : ''}
          {block.pick.title} ·{' '}
          {spent < block.minutes
            ? block.minutes - spent + ' min left'
            : 'Finish this turn when ready'}
        </span>
        <button onClick={on}>
          {next ? 'Next · ' + next.pick.title : 'Finish'}
          <Icon name="arrow" size={15} />
        </button>
      </div>
      <p className="piece-reason">{block.pick.reason}</p>
      <PieceSpot
        key={at}
        pick={block.pick}
        preview={preview}
        setPreview={setPreview}
        visitRef={visitRef}
        after={
          <button className="primary" onClick={on}>
            {next ? 'Next · ' + next.pick.title : 'Finish'}{' '}
            <Icon name="arrow" size={16} />
          </button>
        }
      />
      {at > 0 && at % 2 === 0 && (
        <p className="piece-note">You’ve been sitting a while. Stand up for a minute.</p>
      )}
    </>
  );
}
