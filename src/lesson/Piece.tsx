import { useEffect, useMemo, useRef, useState } from 'react';
import { session, useAudioTick } from '../audio/index.ts';
import { arrangement, example } from '../reading/music.ts';
import { useAudition } from '../song/useAudition.ts';
import { courses } from '../song/course/plan.ts';
import { piece as song, songUrl } from '../song/catalog.ts';
import Icon from '../Icon.tsx';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { useMidiState } from '../midi.ts';
import { useProgressStore } from '../store/index.ts';
import { stageOf, syllabusStages } from './stages.ts';
import Lesson from './Lesson.tsx';
import Long from './Long.tsx';
import { barsText, repeats, wholePage } from './music.ts';
import { pieceUrl, setPieces, taughtPiece } from './pieces/index.ts';
import { pass, speedOf, type TaughtPiece } from './plan.ts';
import {
  levelText,
  nextStep,
  setPlan,
  stateOf,
  stepNames,
  WHOLE,
  type PieceProgress,
} from './progress.ts';
import { useEngraved } from './score.ts';
import '../first/first.css';
import '../reading/reading.css';
import '../book/book.css';
import './lesson.css';

const levels = ['', 'Easier', 'Some work', 'Hard'];

/** The whole piece at full speed, to know where it is going. */
function Listen({ piece }: { piece: TaughtPiece }) {
  const { prepare, busy, issue } = useAudition();
  const [end, setEnd] = useState(0);
  const now = useAudioTick(end > 0, 250);
  const playing = end > 0 && now < end;
  useEffect(() => {
    const hide = () => document.hidden && setEnd(0);
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  async function toggle() {
    setEnd(0);
    if (playing) return session.stopClip();
    if (!(await prepare(true))) return;
    const score = arrangement(wholePage(piece, piece.id));
    setEnd(session.playClip(example(score, piece.tempo))?.endsAtMs ?? 0);
  }
  return (
    <>
      <button disabled={busy} onClick={() => void toggle()}>
        <Icon name={playing ? 'pause' : 'sound'} size={17} />{' '}
        {playing ? 'Stop' : 'Listen'}
      </button>
      {issue && <p role="alert">{issue}</p>}
    </>
  );
}

function Map({ progress }: { progress: PieceProgress }) {
  const { piece, next } = progress;
  const { id, tempo } = piece;
  const { moved, unit } = useEngraved(id);
  const { bars: total, fresh } = useMemo(() => repeats(id), [id]);
  const begun = progress.attempts.length > 0;
  return (
    <div className="reading piece">
      <div className="read-top">
        <span>
          {song(id).composer} <i /> {levelText(piece)}
        </span>
        <a className="text-link" href="#/piece">
          All set pieces <Icon name="next" size={15} />
        </a>
      </div>
      <div className="piece-top">
        <div>
          <h1>{song(id).title}</h1>
          <p>{piece.intro}</p>
          <div className="piece-go">
            <a className="action primary" href={pieceUrl(id, next.id)}>
              {progress.passed
                ? 'Play it through'
                : (begun ? 'Carry on · ' : 'Start · ') +
                  (next.section?.title ?? 'Whole piece')}{' '}
              <Icon name="arrow" size={16} />
            </a>
            <Listen piece={piece} />
            <a className="text-link" href={songUrl(id, 'classical')}>
              Full score
            </a>
          </div>
        </div>
        <dl>
          <div>
            <dt>{fresh}</dt>
            <dd>
              {total === fresh
                ? 'bars, all different.'
                : 'different bars. The other ' + (total - fresh) + ' come back.'}
            </dd>
          </div>
          <div>
            <dt>{speedOf(tempo, 2)}</dt>
            <dd>
              {unit === 2 ? 'eighth notes' : 'beats'} a minute to pass. Full speed is{' '}
              {tempo}.
            </dd>
          </div>
        </dl>
      </div>
      <div className="piece-strip" aria-hidden="true">
        {piece.sections.map((s) => (
          <i
            key={s.id}
            style={{ flexGrow: s.to - s.from + 1 }}
            data-same={!!s.same}
            data-hard={s.hard}
          />
        ))}
      </div>
      <p className="piece-key">
        {piece.sections.some((s) => s.same) && <span data-same="true">Comes back</span>}
        {([1, 2, 3] as const).map(
          (n) =>
            piece.sections.some((s) => !s.same && s.hard === n) && (
              <span key={n} data-hard={n}>
                {levels[n]}
              </span>
            )
        )}
      </p>
      <p>{piece.order}</p>
      <ol className="piece-list">
        {progress.sections.map(({ section, passed, clean, attempts, next }) => {
          const s = section!;
          const state = passed
            ? 'Passed'
            : clean
              ? clean + ' of ' + pass.takes + ' clean takes'
              : s.same
                ? 'You’ll know this'
                : attempts.length
                  ? 'Next · ' + stepNames[next]
                  : levels[s.hard] +
                    ' · ' +
                    s.spots.length +
                    (s.spots.length === 1 ? ' spot to practise' : ' spots to practise');
          return (
            <li key={s.id}>
              <a href={pieceUrl(id, s.id)} data-done={passed}>
                <i data-hard={s.hard} data-same={!!s.same} />
                <span>
                  <strong>{s.title}</strong>
                  <small>{s.about}</small>
                </span>
                <small className="piece-state">
                  {barsText(s)}
                  <b>{state}</b>
                </small>
                <Icon name={passed ? 'check' : 'arrow'} size={16} />
              </a>
            </li>
          );
        })}
        <li>
          <a href={pieceUrl(id, WHOLE)} data-done={progress.passed}>
            <i data-hard={3} />
            <span>
              <strong>The whole piece</strong>
              <small>
                Two clean takes pass the piece: 97% of the notes, 85% of them on the beat.
              </small>
            </span>
            <small className="piece-state">
              {'Bars 1 to ' + courses[id].bars}
              <b>
                {progress.passed
                  ? 'Passed'
                  : progress.whole.clean + ' of ' + pass.takes + ' clean takes'}
              </b>
            </small>
            <Icon name={progress.passed ? 'check' : 'arrow'} size={16} />
          </a>
        </li>
      </ol>
      <div className="piece-note">
        <p>
          <strong>On your keyboard.</strong> {piece.keyboard}
          {moved.length > 0 && !/octave/.test(piece.keyboard) && (
            <>
              {' '}
              {moved.length === 1 ? 'Bar ' : 'Bars '}
              {moved.join(', ')} {moved.length === 1 ? 'has a note' : 'have notes'} moved
              an octave to fit it.
            </>
          )}
        </p>
        {piece.unfolded && (
          <p>
            Bars are counted as you play them, with repeats written out, so the numbers
            can run ahead of a printed copy.
          </p>
        )}
        <p>
          {piece.listed
            ? 'The Royal Conservatory sets this piece at Level ' +
              piece.level +
              ' (2022 syllabus). '
            : 'This one isn’t in the Royal Conservatory syllabus. Level ' +
              piece.level +
              ' is this app’s own estimate. '}
          Most finger numbers were worked out by this app, so change any that feel wrong
          and ask a teacher if you have one.
        </p>
      </div>
    </div>
  );
}

function Shelf({ plan, here }: { plan: PieceProgress[]; here: number }) {
  return (
    <div className="reading piece">
      <div className="read-head">
        <div>
          <small>Set pieces</small>
          <h1>{plan.length} pieces, from Level 4 to Level 10</h1>
        </div>
        <a className="text-link" href="#/path">
          Learning path <Icon name="arrow" size={16} />
        </a>
      </div>
      <p>
        Every level has an older piece, a later one and a study. Each is taught section by
        section. Levels follow the Royal Conservatory’s syllabus, or this app’s own
        estimate where it doesn’t list a piece.
      </p>
      {syllabusStages.map(({ stage, number }) => (
        <section key={stage.id} className="piece-stage">
          <h2>
            Stage {number + 1} · {stage.title}
          </h2>
          <ul className="piece-list">
            {setPieces[stage.id as keyof typeof setPieces].map((p) => {
              const progress = plan.find((q) => q.piece === p)!;
              return (
                <li key={p.id}>
                  <a href={pieceUrl(p.id)} data-done={progress.passed}>
                    <i data-hard={0} data-now={number === here} />
                    <span>
                      <strong>{song(p.id).title}</strong>
                      <small>
                        {song(p.id).composer} · {levelText(p)}
                      </small>
                    </span>
                    <small className="piece-state">
                      {progress.attempts.length && !progress.passed
                        ? nextStep(progress)
                        : courses[p.id].bars + ' bars'}
                      <b>{stateOf(progress)}</b>
                    </small>
                    <Icon name={progress.passed ? 'check' : 'arrow'} size={16} />
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Open({ progress, section }: { progress: PieceProgress; section: string }) {
  const device = useMidiState();
  const [preview, setPreview] = useState(!device.connectedInput);
  const visitRef = useRef<string | undefined>(undefined);
  const { piece, sections, whole } = progress;
  useEngraved(piece.id);
  const here = sections.find((s) => s.id === section) ?? whole;
  const own = sections.filter((s) => !s.section!.same);
  const at = own.indexOf(here);
  const onward =
    own.slice(at + 1).find((s) => !s.passed) ?? own.find((s) => !s.passed && s !== here);
  return (
    <div className="reading tune piece">
      <div className="read-top">
        <span>
          {song(piece.id).title} <i />{' '}
          {here.section ? barsText(here.section) : 'Whole piece'}
        </span>
        <a className="text-link" href={pieceUrl(piece.id)}>
          All sections <Icon name="next" size={15} />
        </a>
      </div>
      <Lesson
        key={here.id}
        piece={piece}
        progress={here}
        preview={preview}
        setPreview={setPreview}
        visitRef={visitRef}
        after={
          here === whole ? (
            <a className="action primary" href="#/path">
              Back to your path <Icon name="arrow" size={16} />
            </a>
          ) : (
            <a className="action primary" href={pieceUrl(piece.id, onward?.id ?? WHOLE)}>
              Next · {onward?.section!.title ?? 'The whole piece'}{' '}
              <Icon name="arrow" size={16} />
            </a>
          )
        }
      />
    </div>
  );
}

export default function Piece({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const clock = usePracticeTime();
  // Count a take that was saved since the clock last moved.
  const now = Math.max(clock, s.sessions.at(-1)?.endTs ?? 0);
  const minutes = Number(query.get('minutes'));
  if (minutes > 0) return <Long minutes={Math.min(60, minutes)} />;
  const plan = setPlan(s.sessions, now);
  const piece = taughtPiece(query.get('id'));
  if (!piece) return <Shelf plan={plan} here={stageOf(s.settings, s.sessions, now)} />;
  const progress = plan.find((p) => p.piece === piece)!;
  const section = query.get('section');
  return section ? (
    <Open key={piece.id + section} progress={progress} section={section} />
  ) : (
    <Map progress={progress} />
  );
}
