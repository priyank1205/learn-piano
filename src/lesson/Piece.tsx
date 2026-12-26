import { compactScore, rangeUrl } from '../keyboard/range.ts';
import { findWork, workUrl } from '../recital/programmes.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { studioUrl, workFor } from '../diploma/course.ts';
import { songUrl } from '../song/catalog.ts';
import Icon from '../Icon.tsx';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { useMidiState } from '../midi.ts';
import { store, useProgressStore } from '../store/index.ts';
import type { SavedPiece } from '../store/types.ts';
import { stageOf, syllabusStages } from './stages.ts';
import Lesson from './Lesson.tsx';
import Listen from './Listen.tsx';
import Long from './Long.tsx';
import { barsIn, barsText, repeats } from './music.ts';
import { forget, isPiece, nameOf, useLesson } from './open.ts';
import { pieceUrl, setPieces, taughtPiece } from './pieces/index.ts';
import {
  isOwn,
  pass,
  speedOf,
  type LessonPiece,
  type PieceId,
  type TaughtPiece,
} from './plan.ts';
import {
  levelText,
  nextStep,
  ownPlan,
  pieceAttempts,
  pieceProgress,
  setPlan,
  stateOf,
  stepNames,
  WHOLE,
  type PieceProgress,
} from './progress.ts';
import { drop, engraved } from './score.ts';
import '../first/first.css';
import '../reading/reading.css';
import '../book/book.css';
import './lesson.css';

const levels = ['', 'Easier', 'Some work', 'Hard'];

/** What a person can change about a lesson the app made. */
function Yours({ piece, saved }: { piece: LessonPiece; saved?: SavedPiece }) {
  const [issue, setIssue] = useState('');
  const { id } = piece;
  async function keep(patch: Partial<SavedPiece>) {
    setIssue('');
    try {
      await store.savePiece({
        ...(saved ?? {
          id,
          ...nameOf(id),
          addedAt: Date.now(),
          practise: false,
          lesson: piece,
        }),
        ...patch,
      });
      forget(id);
    } catch {
      setIssue('Couldn’t save that. Please try again.');
    }
  }
  async function remove() {
    const sure = window.confirm(
      'Remove “' +
        nameOf(id).title +
        '” from this app? Its notes are deleted. Your practice history stays.'
    );
    if (!sure) return;
    try {
      await store.removePiece(id);
      forget(id);
      drop(id);
      window.location.hash = '#/piece';
    } catch {
      setIssue('Couldn’t remove it. Please try again.');
    }
  }
  return (
    <div className="piece-yours">
      <button
        aria-pressed={!!saved?.practise}
        onClick={() => void keep({ practise: !saved?.practise })}
      >
        <Icon name={saved?.practise ? 'check' : 'bookmark'} size={16} />{' '}
        {saved?.practise ? 'In your practice' : 'Add to my practice'}
      </button>
      <label>
        Full speed
        <input
          type="number"
          min={30}
          max={260}
          defaultValue={piece.tempo}
          onBlur={(e) => {
            const tempo = Math.round(Number(e.target.value));
            if (tempo < 30 || tempo > 260) e.target.value = String(piece.tempo);
            else if (tempo !== piece.tempo) void keep({ lesson: { ...piece, tempo } });
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </label>
      {isOwn(id) && (
        <button className="text-link" onClick={() => void remove()}>
          Remove this song
        </button>
      )}
      {issue && <p role="alert">{issue}</p>}
    </div>
  );
}

function Map({ progress, saved }: { progress: PieceProgress; saved?: SavedPiece }) {
  const { piece, next } = progress;
  const { id, tempo } = piece;
  const { moved, unit } = engraved(id);
  const compact = compactScore(useProgressStore().settings);
  const name = nameOf(id);
  const concert = !piece.diploma && findWork(id);
  const set = taughtPiece(id);
  const { bars: total, fresh } = useMemo(() => repeats(id), [id]);
  const begun = progress.attempts.length > 0;
  return (
    <div className="reading piece">
      <div className="read-top">
        <span>
          {name.composer && (
            <>
              {name.composer} <i />{' '}
            </>
          )}
          {levelText(piece)}
        </span>
        <a className="text-link" href={piece.diploma ? studioUrl(id) : '#/piece'}>
          {piece.diploma ? 'Diploma studio' : set ? 'All set pieces' : 'All pieces'}{' '}
          <Icon name="next" size={15} />
        </a>
      </div>
      <div className="piece-top">
        <div>
          <h1>{name.title}</h1>
          <p>{piece.intro}</p>
          {!!moved.length && (
            <a className="text-link" href={rangeUrl(id)}>
              {compact ? '61-key copy' : 'As written'} · Compare {moved.length} changed{' '}
              {moved.length === 1 ? 'bar' : 'bars'} <Icon name="arrow" size={16} />
            </a>
          )}
          <div className="piece-go">
            <a className="action primary" href={pieceUrl(id, next.id, piece.diploma)}>
              {progress.passed
                ? 'Play it through'
                : (begun ? 'Carry on · ' : 'Start · ') +
                  (next.section?.title ?? 'Whole piece')}{' '}
              <Icon name="arrow" size={16} />
            </a>
            <Listen piece={piece} />
            {concert && (
              <a className="text-link" href={workUrl(concert)}>
                Prepare my performance <Icon name="arrow" size={15} />
              </a>
            )}
            {!isOwn(id) && (
              <a className="text-link" href={songUrl(id, 'classical')}>
                Full score
              </a>
            )}
          </div>
          {piece.auto && <Yours key={piece.tempo} piece={piece} saved={saved} />}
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
              {piece.diploma ? (
                'bpm for the pulse check. Shape your own tempo in performance.'
              ) : (
                <>
                  {unit === 2 ? 'eighth notes' : 'beats'} a minute to pass. Full speed is{' '}
                  {tempo}.
                </>
              )}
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
              <a href={pieceUrl(id, s.id, piece.diploma)} data-done={passed}>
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
          <a href={pieceUrl(id, WHOLE, piece.diploma)} data-done={progress.passed}>
            <i data-hard={3} />
            <span>
              <strong>The whole piece</strong>
              <small>
                Two clean takes pass the piece: 97% of the notes, 85% of them on the beat.
              </small>
            </span>
            <small className="piece-state">
              {'Bars 1 to ' + name.bars}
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
        {compact && (
          <p>
            <strong>On your keyboard.</strong> {piece.keyboard}
            {moved.length > 0 && !/octave/.test(piece.keyboard) && (
              <>
                {' '}
                {barsIn(moved)} {moved.length === 1 ? 'has a note' : 'have notes'} moved
                an octave to fit it.
              </>
            )}
          </p>
        )}
        {piece.unfolded && (
          <p>
            Bars are counted as you play them, with repeats written out, so the numbers
            can run ahead of a printed copy.
          </p>
        )}
        {saved?.notes?.map((note) => (
          <p key={note}>{note}</p>
        ))}
        <p>
          {piece.diploma
            ? 'These lessons use a practice copy reconstructed from the library score. Check the notation, ornamentation and suggested fingering against your edition with a teacher.'
            : !set
              ? 'The app worked out the sections, the hard spots and the finger numbers by itself, and no teacher has checked them. If a finger feels wrong, use one that feels better.'
              : set.listed
                ? 'The Royal Conservatory sets this piece at Level ' +
                  set.level +
                  ' (2022 syllabus). ' +
                  fingers
                : 'This one isn’t in the Royal Conservatory syllabus. Level ' +
                  set.level +
                  ' is this app’s own estimate. ' +
                  fingers}
        </p>
      </div>
    </div>
  );
}

const fingers =
  'Most finger numbers were worked out by this app, so change any that feel wrong and ask a teacher if you have one.';

function Row({ progress, now }: { progress: PieceProgress; now?: boolean }) {
  const { piece } = progress;
  const { title, composer, bars } = nameOf(piece.id);
  return (
    <li>
      <a href={pieceUrl(piece.id)} data-done={progress.passed}>
        <i data-hard={0} data-now={now} />
        <span>
          <strong>{title}</strong>
          <small>{[composer, levelText(piece)].filter(Boolean).join(' · ')}</small>
        </span>
        <small className="piece-state">
          {progress.attempts.length && !progress.passed
            ? nextStep(progress)
            : bars + ' bars'}
          <b>{stateOf(progress)}</b>
        </small>
        <Icon name={progress.passed ? 'check' : 'arrow'} size={16} />
      </a>
    </li>
  );
}

function Shelf({
  plan,
  own,
  here,
}: {
  plan: PieceProgress<TaughtPiece>[];
  own: PieceProgress[];
  here: number;
}) {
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
      <section className="piece-stage">
        <h2>Your pieces</h2>
        {own.length > 0 && (
          <ul className="piece-list">
            {own.map((p) => (
              <Row key={p.piece.id} progress={p} />
            ))}
          </ul>
        )}
        <p className="piece-any">
          {own.length
            ? 'Any other piece can have a lesson too. '
            : 'Any piece can have a lesson like these. The app works out the sections, fingers and hard spots. '}
          <a className="text-link" href="#/add">
            Add a song file <Icon name="arrow" size={15} />
          </a>{' '}
          <a className="text-link" href="#/songs?view=classical">
            Choose a classical piece <Icon name="arrow" size={15} />
          </a>
        </p>
      </section>
      {syllabusStages.map(({ stage, number }) => (
        <section key={stage.id} className="piece-stage">
          <h2>
            Stage {number + 1} · {stage.title}
          </h2>
          <ul className="piece-list">
            {setPieces[stage.id as keyof typeof setPieces].map((p) => (
              <Row
                key={p.id}
                progress={plan.find((q) => q.piece === p)!}
                now={number === here}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Open({
  progress,
  section,
  bar,
}: {
  progress: PieceProgress;
  section: string;
  bar: number;
}) {
  const device = useMidiState();
  const [preview, setPreview] = useState(!device.connectedInput);
  const visitRef = useRef<string | undefined>(undefined);
  const { piece, sections, whole } = progress;
  const concert = !piece.diploma && findWork(piece.id);
  const here = sections.find((s) => s.id === section) ?? whole;
  const own = sections.filter((s) => !s.section!.same);
  const at = own.indexOf(here);
  const onward =
    own.slice(at + 1).find((s) => !s.passed) ?? own.find((s) => !s.passed && s !== here);
  return (
    <div className="reading tune piece">
      <div className="read-top">
        <span>
          {piece.diploma && (
            <>
              <a className="text-link" href={studioUrl(piece.id)}>
                Diploma studio
              </a>{' '}
              <i />{' '}
            </>
          )}
          {nameOf(piece.id).title} <i />{' '}
          {here.section ? barsText(here.section) : 'Whole piece'}
        </span>
        <a className="text-link" href={pieceUrl(piece.id, undefined, piece.diploma)}>
          All sections <Icon name="next" size={15} />
        </a>
      </div>
      <Lesson
        key={here.id}
        piece={piece}
        progress={here}
        initialBar={bar}
        preview={preview}
        setPreview={setPreview}
        visitRef={visitRef}
        after={
          here === whole ? (
            <a
              className="action primary"
              href={
                piece.diploma
                  ? studioUrl(piece.id)
                  : concert
                    ? workUrl(concert)
                    : '#/path'
              }
            >
              {piece.diploma
                ? 'Review your performance'
                : concert
                  ? 'Prepare my performance'
                  : 'Back to your path'}{' '}
              <Icon name="arrow" size={16} />
            </a>
          ) : (
            <a
              className="action primary"
              href={pieceUrl(piece.id, onward?.id ?? WHOLE, piece.diploma)}
            >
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
  const id = query.get('id');
  if (!isPiece(id))
    return (
      <Shelf
        plan={setPlan(s.sessions, now)}
        own={ownPlan(s.pieces, s.sessions, now)}
        here={stageOf(s.settings, s.sessions, now)}
      />
    );
  const diploma = !!(query.has('diploma') && workFor(id));
  return (
    <One
      key={id + String(diploma)}
      diploma={diploma}
      id={id}
      section={query.get('section')}
      bar={query.has('bar') ? Number(query.get('bar')) : NaN}
      now={now}
    />
  );
}

function One({
  id,
  bar,
  section,
  now,
  diploma,
}: {
  diploma: boolean;
  bar: number;
  id: PieceId;
  section: string | null;
  now: number;
}) {
  const s = useProgressStore();
  const piece = useLesson(id, diploma);
  const saved = s.pieces.find((p) => p.id === id);
  const progress = useMemo(
    () => pieceProgress(piece, pieceAttempts(s.sessions), now),
    [piece, s.sessions, now]
  );
  // A lesson the app made is kept from the first note, so its sections stay
  // where they were when the practice on them was saved.
  const begun = progress.attempts.length > 0;
  useEffect(() => {
    if (!piece.auto || !begun || saved) return;
    void store
      .savePiece({
        id,
        ...nameOf(id),
        addedAt: Date.now(),
        practise: false,
        lesson: piece,
      })
      .catch(() => undefined);
  }, [begun, id, piece, saved]);
  return section ? (
    <Open key={section + '/' + bar} progress={progress} section={section} bar={bar} />
  ) : (
    <Map progress={progress} saved={saved} />
  );
}
