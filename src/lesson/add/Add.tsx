import { compactScore } from '../../keyboard/range.ts';
import { useEffect, useRef, useState } from 'react';
import Icon from '../../Icon.tsx';
import { arrangement } from '../../reading/music.ts';
import Sheet from '../../reading/Sheet.tsx';
import { store, useProgressStore } from '../../store/index.ts';
import { pageOf } from '../score.ts';
import { forget } from '../open.ts';
import Listen from '../Listen.tsx';
import { pieceUrl } from '../pieces/index.ts';
import type { OwnId } from '../plan.ts';
import { draft, idFor, nameFrom, readSong, type Draft } from './file.ts';
import { guessRoles, type Role, type Roles } from './hands.ts';
import type { Source } from './source.ts';
import '../../first/first.css';
import '../../reading/reading.css';
import '../lesson.css';
import './add.css';

const roleNames: Record<Role, string> = {
  right: 'Right hand',
  left: 'Left hand',
  both: 'Both hands',
  none: 'Leave out',
};
const pretty = (name: string) => name.replace(/b$/, '♭').replace('#', '♯');
const say = (e: unknown) =>
  e instanceof Error ? e.message : 'The app couldn’t read that file.';

function Drop({ onFile, busy }: { onFile: (file: File) => void; busy: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      className="add-drop"
      data-over={over}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file && !busy) onFile(file);
      }}
    >
      <Icon name="song" size={30} />
      <strong>{busy ? 'Reading it…' : 'Drop a song file here'}</strong>
      <small>MusicXML, MXL or MIDI</small>
      <button className="primary" disabled={busy} onClick={() => input.current?.click()}>
        Choose a file
      </button>
      <input
        ref={input}
        type="file"
        aria-label="Song file"
        accept=".musicxml,.mxl,.xml,.mid,.midi"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    </div>
  );
}

function Check({ id, source, file }: { id: OwnId; source: Source; file: string }) {
  const { settings } = useProgressStore();
  const [title, setTitle] = useState(source.title || nameFrom(file));
  const [composer, setComposer] = useState(source.composer);
  const [roles, setRoles] = useState<Roles>(() => guessRoles(source.lines));
  const [tempo, setTempo] = useState<number>();
  const [made, setMade] = useState<Draft>();
  const [issue, setIssue] = useState('');
  const [saving, setSaving] = useState(false);
  const point = settings.splitPoint;
  const compact = compactScore(settings);
  useEffect(() => {
    // Give the screen a moment to say it is working before the work starts.
    const timer = setTimeout(() => {
      try {
        setMade(draft(id, source, roles, point, compact));
        setIssue('');
      } catch (e) {
        setMade(undefined);
        setIssue(say(e));
      }
    }, 30);
    return () => clearTimeout(timer);
  }, [id, source, roles, point, compact]);
  const lines = source.lines.filter((l) => l.notes.length);
  const lesson = made && { ...made.lesson, tempo: tempo ?? made.lesson.tempo };
  const own = lesson?.sections.filter((s) => !s.same).length ?? 0;

  async function save() {
    if (!made || !lesson) return;
    setSaving(true);
    try {
      await store.savePiece({
        id,
        title: title.trim() || 'Untitled',
        composer: composer.trim(),
        bars: made.bars,
        addedAt: Date.now(),
        practise: true,
        lesson,
        score: made.raw,
        ...(source.notes.length ? { notes: source.notes } : {}),
      });
      forget(id);
      window.location.hash = pieceUrl(id);
    } catch {
      setIssue('Couldn’t save the song. Please try again.');
      setSaving(false);
    }
  }
  return (
    <>
      <div className="add-fields">
        <label>
          Title
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Composer or artist
          <input
            type="text"
            value={composer}
            onChange={(e) => setComposer(e.target.value)}
          />
        </label>
        <label>
          Full speed
          <input
            type="number"
            min={30}
            max={260}
            value={tempo ?? made?.lesson.tempo ?? ''}
            onChange={(e) => setTempo(Number(e.target.value) || undefined)}
          />
        </label>
      </div>
      <fieldset className="add-lines">
        <legend>Who plays what</legend>
        {lines.map((line) => (
          <label key={line.id}>
            <span>
              {line.name} <small>{line.notes.length} notes</small>
            </span>
            <select
              value={roles[line.id]}
              onChange={(e) => {
                setMade(undefined);
                setRoles({ ...roles, [line.id]: e.target.value as Role });
              }}
            >
              {(Object.keys(roleNames) as Role[]).map((role) => (
                <option key={role} value={role}>
                  {roleNames[role]}
                </option>
              ))}
            </select>
          </label>
        ))}
      </fieldset>
      {issue && <p role="alert">{issue}</p>}
      {!made && !issue && <p role="status">Working out the lesson…</p>}
      {made && lesson && (
        <>
          <p className="add-summary">
            {made.bars} bars in {pretty(made.score.keys[0]![1])} {made.score.keys[0]![2]},{' '}
            {made.score.time.join('/')}. {own} {own === 1 ? 'section' : 'sections'} to
            learn.
          </p>
          <div className="read-paper add-paper">
            <Preview draft={made} />
          </div>
          {made.notes.map((note) => (
            <p className="piece-note" key={note}>
              {note}
            </p>
          ))}
          <div className="piece-go">
            <button className="primary" disabled={saving} onClick={() => void save()}>
              {saving ? 'Saving…' : 'Save and open the lesson'}{' '}
              <Icon name="arrow" size={16} />
            </button>
            <Listen piece={lesson} />
          </div>
        </>
      )}
    </>
  );
}

/** The first line or two, to see whether the file was read properly. */
function Preview({ draft: { lesson, score, bars } }: { draft: Draft }) {
  const page = pageOf(lesson.id, score.first, Math.min(4, bars), '', score);
  return <Sheet score={arrangement(page)} bar={0} whole />;
}

export default function Add() {
  const s = useProgressStore();
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const [open, setOpen] = useState<{ id: OwnId; source: Source; file: string }>();
  async function read(file: File) {
    setBusy(true);
    setIssue('');
    setOpen(undefined);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const source = await readSong(bytes);
      setOpen({ id: await idFor(bytes), source, file: file.name });
    } catch (e) {
      setIssue(say(e));
    } finally {
      setBusy(false);
    }
  }
  const known = open && s.pieces.find((p) => p.id === open.id);
  return (
    <div className="reading piece add">
      <div className="read-head">
        <h1>Add a song</h1>
        <a className="text-link" href="#/piece">
          Your pieces <Icon name="next" size={15} />
        </a>
      </div>
      {!open && (
        <p>
          The app writes out the music, works out fingers, finds the hard spots and splits
          it into sections you can learn one at a time.
        </p>
      )}
      {known ? (
        <>
          <p>You already added “{known.title}”.</p>
          <div className="piece-go">
            <a className="action primary" href={pieceUrl(known.id)}>
              Open it <Icon name="arrow" size={16} />
            </a>
            <button onClick={() => setOpen(undefined)}>Add a different one</button>
          </div>
        </>
      ) : open ? (
        <>
          <Check key={open.id} {...open} />
          <button className="text-link" onClick={() => setOpen(undefined)}>
            Use a different file
          </button>
        </>
      ) : (
        <Drop busy={busy} onFile={(file) => void read(file)} />
      )}
      {issue && <p role="alert">{issue}</p>}
      {!open && (
        <div className="piece-note">
          <p>
            <strong>Where to get one.</strong> MuseScore, Sibelius, Finale and Dorico can
            all export MusicXML, and it gives the best result. MIDI works too, but the app
            has to guess the note names and sometimes the hands. PDFs, photos and
            recordings won’t work, because they hold a picture or a sound and not the
            notes.
          </p>
          <p>The file stays on this device. Nothing is uploaded.</p>
        </div>
      )}
    </div>
  );
}
