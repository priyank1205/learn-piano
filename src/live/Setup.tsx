import { useState } from 'react';
import { songIds, piece, isSong } from '../song/catalog.ts';
import { useProgressStore } from '../store/index.ts';
import { library, personal, type Project } from './plan.ts';
import { projectUrl, sessionUrl, type Step } from './path.ts';
import { update } from './save.ts';

const songs = songIds.toSorted((a, b) => piece(a).title.localeCompare(piece(b).title));
export default function Setup({
  p,
  cancel,
  step,
  destination,
}: {
  p: Project;
  cancel: () => void;
  step?: Step;
  destination?: (key: string) => string;
}) {
  const { settings } = useProgressStore();
  const saved = settings.live?.projects ?? [];
  const [draft, set] = useState(p);
  const [ownName, name] = useState(p.song ? '' : p.title);
  const [list, changeList] = useState(p.order?.join('\n') ?? '');
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const [search, find] = useState('');
  const patch = (changes: Partial<Project>) => set({ ...draft, ...changes });
  const key = draft.song ?? personal(ownName);
  const duplicate = key !== draft.key && saved.some((x) => x.key === key);
  const locked = !draft.song && key === draft.key && saved.some((x) => x.key === key);
  const order = list
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
  const distinct = new Set(order.map(personal)).size;
  const valid =
    !!draft.intention.trim() &&
    !!draft.landmark.trim() &&
    (draft.song
      ? Number.isInteger(draft.bar) && draft.bar! > 1 && draft.bar! < draft.bars!
      : !!ownName.trim() && (!order.length || distinct >= 2)) &&
    !duplicate;
  function choose(id: string) {
    const found = saved.find((x) => x.key === id);
    if (found) {
      set(found);
      name(found.song ? '' : found.title);
      changeList(found.order?.join('\n') ?? '');
      return;
    }
    if (isSong(id)) {
      const project = library(id);
      const intention =
        settings.diploma?.intentions?.[id] ?? settings.recital?.intentions?.[id]?.text;
      set({ ...project, intention: intention || project.intention });
    } else {
      name('');
      changeList('');
      set({ key: 'new', title: '', landmark: '', intention: 'Bring out the main line.' });
    }
  }
  async function save() {
    if (!valid || busy) return;
    wait(true);
    try {
      const value = {
        ...draft,
        key,
        title: draft.song ? draft.title : ownName.trim(),
        order: draft.song || !order.length ? undefined : locked ? draft.order : order,
        landmark: draft.landmark.trim(),
        intention: draft.intention.trim(),
      };
      await update(value);
      cancel();
      window.location.hash = destination
        ? destination(value.key)
        : step
          ? sessionUrl(value.key, step)
          : projectUrl(value.key);
    } catch {
      warn('Couldn’t save the plan. Your edits are here. Try again.');
      wait(false);
    }
  }
  return (
    <section className="mu-panel ls-setup">
      <span className="mu-label">My performance</span>
      <h2>Choose music you know</h2>
      <label>
        Piece or programme
        <select
          value={draft.song || saved.some((x) => x.key === draft.key) ? draft.key : 'new'}
          onChange={(e) => choose(e.target.value)}
        >
          {saved.length > 0 && (
            <optgroup label="My plans">
              {saved.map((v) => (
                <option key={v.key} value={v.key}>
                  {v.title}
                </option>
              ))}
            </optgroup>
          )}
          <option value="new">My own piece or programme…</option>
          <optgroup label="Library">
            {songs
              .filter(
                (id) =>
                  !saved.some((x) => x.key === id) &&
                  (draft.key === id ||
                    (piece(id).title + ' ' + piece(id).composer)
                      .toLowerCase()
                      .includes(search.trim().toLowerCase()))
              )
              .map((id) => (
                <option key={id} value={id}>
                  {piece(id).title} · {piece(id).composer}
                </option>
              ))}
          </optgroup>
        </select>
      </label>
      {draft.song ? (
        <details>
          <summary>Search the library</summary>
          <label>
            Filter by title or composer
            <input
              type="search"
              value={search}
              onChange={(e) => find(e.target.value)}
              placeholder="Filter choices above…"
            />
          </label>
        </details>
      ) : (
        <label>
          Title for this complete piece or set
          <input
            value={ownName}
            maxLength={96}
            onChange={(e) => name(e.target.value)}
            placeholder="My winter recital"
          />
          <small>
            Use a new title if the programme changes. Each title keeps separate results.
          </small>
        </label>
      )}
      {!draft.song && (
        <label>
          Recital programme · optional
          <textarea
            value={list}
            rows={3}
            maxLength={1600}
            readOnly={locked}
            onChange={(e) => changeList(e.target.value)}
            placeholder="One work per line, in playing order"
          />
          <small>
            {locked
              ? 'Use a new title to change the programme.'
              : order.length && distinct < 2
                ? 'Add a second work or clear this field for a single piece.'
                : 'For a full recital, list at least two contrasting works. Leave blank for one piece.'}
          </small>
        </label>
      )}
      {duplicate && (
        <p role="alert">This title already has a plan. Choose it from My plans.</p>
      )}
      <label>
        What should listeners hear?
        <input
          value={draft.intention}
          maxLength={140}
          onChange={(e) => patch({ intention: e.target.value })}
        />
      </label>
      <div className="ls-fields">
        {draft.song && (
          <label>
            Return bar
            <input
              type="number"
              min={2}
              max={draft.bars! - 1}
              value={draft.bar ?? ''}
              onChange={(e) =>
                patch({ bar: e.target.valueAsNumber || undefined, landmark: '' })
              }
            />
            <small>2 to {draft.bars! - 1} · Practice edition</small>
          </label>
        )}
        <label>
          Landmark in the music
          <input
            value={draft.landmark}
            maxLength={90}
            onChange={(e) => patch({ landmark: e.target.value })}
            placeholder="Where the opening returns"
          />
          <small>
            {draft.landmark.trim()
              ? 'A place you could start again without a run-up.'
              : 'Name your return point to save this plan.'}
          </small>
        </label>
      </div>
      <div className="ls-fields">
        <label>
          Event date · optional
          <input
            type="date"
            value={draft.date ?? ''}
            onChange={(e) => patch({ date: e.target.value || undefined })}
          />
        </label>
        <label>
          Occasion · optional
          <input
            value={draft.occasion ?? ''}
            maxLength={70}
            placeholder="Home concert"
            onChange={(e) => patch({ occasion: e.target.value })}
          />
        </label>
      </div>
      <div className="mu-row">
        <button className="primary" disabled={!valid || busy} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Use this plan'}
        </button>
        <button onClick={cancel} disabled={busy}>
          Cancel
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
