import { useMemo, useState } from 'react';
import { key, valid } from '../artistry/plan.ts';
import { Score } from '../artistry/Score.tsx';
import { work } from '../artistry/scores.ts';
import { piece } from '../song/catalog.ts';
import { courses, type CourseId } from '../song/course/plan.ts';
import { useProgressStore } from '../store/index.ts';
import { collection, matching, type MusicSource } from './sources.ts';
import './music.css';

export function ChooseScore({
  now,
  choose,
  pending,
}: {
  now: number;
  choose: (source: MusicSource) => void;
  pending: boolean;
}) {
  const { settings, sessions } = useProgressStore();
  const { works, titles } = useMemo(
    () => collection(settings, sessions, now),
    [settings, sessions, now]
  );
  const [paper, own] = useState(!works.length);
  const [filter, search] = useState('');
  const [selected, select] = useState<CourseId>();
  const [title, write] = useState('');
  const list = matching(works, filter);
  const id = selected && list.includes(selected) ? selected : list[0];
  const duplicate = titles.has(key(title));
  const source: MusicSource | undefined = paper
    ? valid(title) && !duplicate
      ? { kind: 'paper', title: title.trim() }
      : undefined
    : id && { kind: 'work', id, title: work(id) };
  const [confirmed, confirm] = useState('');
  const identity =
    source && (source.kind === 'paper' ? 'book/' + source.title : 'score/' + source.id);
  return (
    <div className="ia-stack ci-sources">
      <p>
        Pick a whole piece or movement you can read slowly. Leave room to listen as you
        play.
      </p>
      <div className="ia-tabs" role="group" aria-label="Source of music">
        <button
          type="button"
          aria-pressed={!paper}
          onClick={() => {
            own(false);
            confirm('');
          }}
        >
          Library
        </button>
        <button
          type="button"
          aria-pressed={paper}
          onClick={() => {
            own(true);
            confirm('');
          }}
        >
          My own score
        </button>
      </div>
      {paper ? (
        <>
          <label>
            Composer and title
            <input
              maxLength={140}
              value={title}
              placeholder="Include the movement or catalogue number"
              onChange={(e) => {
                write(e.target.value);
                confirm('');
              }}
            />
          </label>
          {duplicate ? (
            <p role="alert">You’ve used this piece before. Choose a fresh score.</p>
          ) : (
            <small>
              Keep your book or PDF with you. The app saves only the name and your
              practice decisions.
            </small>
          )}
        </>
      ) : !works.length ? (
        <p role="status">
          You’ve worked through the available scores. Bring a book or PDF to start a new
          piece.
        </p>
      ) : (
        <div className="ia-stack ci-find">
          <input
            type="search"
            aria-label="Search new scores"
            placeholder="Title, composer or catalogue number"
            value={filter}
            onChange={(e) => {
              search(e.target.value);
              select(undefined);
              confirm('');
            }}
          />
          {id ? (
            <>
              <label>
                {filter.trim() ? 'Matching scores' : 'Unfamiliar scores'}
                <select
                  value={id}
                  onChange={(e) => {
                    select(e.target.value as CourseId);
                    confirm('');
                  }}
                >
                  {list.map((x) => (
                    <option value={x} key={x}>
                      {[piece(x).title, piece(x).composer].filter(Boolean).join(' · ')}
                    </option>
                  ))}
                </select>
              </label>
              <div className="ia-row">
                <span aria-live="polite">
                  <span className="ci-selection">
                    {work(id)}
                    <br />
                  </span>
                  {piece(id).level} · {courses[id].bars} bars
                </span>
                {list.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      select(list[(list.indexOf(id) + 1) % list.length]);
                      confirm('');
                    }}
                  >
                    Try another
                  </button>
                )}
              </div>
            </>
          ) : (
            <p role="status">
              No new scores match. Try a different title or use your own copy.
            </p>
          )}
        </div>
      )}
      {source && (
        <label className="ia-check">
          <input
            type="checkbox"
            checked={confirmed === identity}
            onChange={(e) => confirm(e.target.checked ? identity! : '')}
          />
          I haven’t studied or played this piece before.
        </label>
      )}
      <button
        type="button"
        className="primary"
        disabled={pending || !source || confirmed !== identity}
        onClick={() => {
          if (source && confirmed === identity) choose(source);
        }}
      >
        {pending ? 'Saving…' : 'Use this score →'}
      </button>
    </div>
  );
}

export function Music({ source }: { source: MusicSource }) {
  if (source.kind === 'paper')
    return (
      <p>
        Use your own copy of <strong>{source.title}</strong>. Keep the score with you when
        you close the app.
      </p>
    );
  return (
    <div className="ia-stack ci-sheet">
      <small>
        Study copy · Print or save as PDF. Check the notes and markings against your
        performance edition.
      </small>
      <Score key={source.id} source={source} />
    </div>
  );
}
