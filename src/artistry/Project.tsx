import { useState } from 'react';
import { card, download } from './notes.ts';
import { RecordPhrase, Pair } from './Takes.tsx';
import {
  colours,
  distinct,
  keep,
  offline,
  retries,
  stepOf,
  valid,
  type Colour,
  type MapNote,
  type Project,
  type Return,
  type Send,
} from './plan.ts';

type Props = { project: Project; send: Send };
type Prompt = { label: string; value: string; set: (s: string) => void; hint?: string };
function Line({ label, value, set, hint }: Prompt) {
  return (
    <label>
      {label}
      <textarea
        rows={2}
        maxLength={360}
        value={value}
        placeholder={hint}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
const questions: Record<Colour, string> = {
  Timing:
    'Where could you stretch a beat and still make the next downbeat feel inevitable?',
  Articulation:
    'How much air belongs between these notes? Keep the written slurs and try two lengths of release.',
  Balance: 'Whose line is speaking? Sing it, then let a different inner voice answer.',
  Tone: 'Try a warmer attack and a clearer one at the same tempo. Listen to the decay.',
  Pedal:
    'Where does the bass change? Compare a clean lift with a little overlap and listen for blur.',
  Phrasing:
    'Sing the line twice, aiming for a different peak each time. Which arrival fits the harmony?',
  Other:
    'Play a very literal version. What detail would you miss if you left it that way?',
};
const empty: MapNote = { spot: '', intent: '', first: '', colour: 'Phrasing' };
function MapFields({
  map: m,
  edit,
  guide,
  after = false,
}: {
  map: MapNote;
  edit: (note: MapNote) => void;
  guide: boolean;
  after?: boolean;
}) {
  return (
    <>
      <Line
        label={
          after
            ? 'Where did the score shape your decision?'
            : 'Which detail in the score caught your ear?'
        }
        hint={guide ? 'A bar number and a clue, like a rest before a return' : undefined}
        value={m.spot}
        set={(spot) => edit({ ...m, spot })}
      />
      <Line
        label={
          after
            ? 'What did you want someone to feel?'
            : 'What do you want a listener to feel?'
        }
        value={m.intent}
        set={(intent) => edit({ ...m, intent })}
        hint={guide ? 'A few words in your own voice' : undefined}
      />
      <label>
        One musical choice
        <select
          value={m.colour}
          onChange={(e) => edit({ ...m, colour: e.target.value as Colour })}
        >
          {colours.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <Line
        label={after ? 'What did you decide to do?' : 'How will you make that audible?'}
        value={m.first}
        set={(first) => edit({ ...m, first })}
        hint={guide ? 'Describe one thing you’ll change at the piano' : undefined}
      />
    </>
  );
}
function MapScore({ project: p, send, latest }: Props & { latest?: Project }) {
  const [map, edit] = useState(empty);
  const guide = p.stage === 0;
  return (
    <div className="ia-stack">
      {guide ? (
        <>
          <p>Scan the score silently. Hum one phrase before touching the keys.</p>
          <details>
            <summary>Help me read the clues</summary>
            <p>
              Find a repeat and circle the first difference. Look for a high note, a
              longer note or a new bass. Which one sounds like a destination when you sing
              it?
            </p>
            <p>
              Keep the composer’s marks. Where the page leaves room, try two ways of
              getting there.
            </p>
          </details>
        </>
      ) : p.stage === 1 && latest?.map ? (
        <p>
          Last time you explored {latest.map.colour.toLowerCase()}. Try a different way to
          shape a phrase, or make the opposite case this time.
        </p>
      ) : (
        <p>
          Read through once without stopping. Pick one passage that could work two ways.
        </p>
      )}
      <MapFields map={map} edit={edit} guide={guide} />
      <button
        className="primary"
        disabled={!valid(map.spot, map.intent, map.first)}
        onClick={() => send({ type: 'map', map })}
      >
        Save my idea
      </button>
    </div>
  );
}
function Contrast({ project: p, send }: Props) {
  const [other, edit] = useState('');
  const first = p.map!.first;
  return (
    <div className="ia-stack">
      <blockquote>{first}</blockquote>
      <p>
        Keep the notes and the written marks. Give the same passage a different character
        you could honestly defend.
      </p>
      {p.stage < 2 && (
        <details>
          <summary>Give me a question</summary>
          <p>{questions[p.map!.colour]}</p>
        </details>
      )}
      <Line label="What will you change in this reading?" value={other} set={edit} />
      {valid(other) && !distinct(first, other) && (
        <small>Make one audible change to your first idea.</small>
      )}
      <button
        className="primary"
        disabled={!distinct(first, other)}
        onClick={() => send({ type: 'contrast', other: other.trim() })}
      >
        Try this reading
      </button>
    </div>
  );
}
function Rehearse({ project: p, send }: Props) {
  const [repair, write] = useState('');
  const [landmark, mark] = useState('');
  return (
    <div className="ia-stack">
      <span className="ia-kicker">
        You chose the {p.choice?.pick ? 'other' : 'first'} reading
        {p.choice?.shuffled ? ' · Hidden order' : ''}
      </span>
      <blockquote>{keep(p)}</blockquote>
      <p>{p.choice?.why}</p>
      <Line
        label="Where did the sound slip away? How will you fix it?"
        value={repair}
        set={write}
        hint={
          p.stage === 0
            ? 'Name one spot and a small test you can repeat on your own'
            : undefined
        }
      />
      {p.stage < 2 && (
        <details>
          <summary>Help me design a small test</summary>
          <p>
            If the line disappears, sing it while playing only the bass. Add the other
            notes quietly and check whether you can still sing along.
          </p>
          <p>
            If you lose the pulse at a join, start on the far side. Add one beat before
            the join and play through it without stopping.
          </p>
        </details>
      )}
      {p.stage === 2 && (
        <Line
          label="Name a restart point and the sound that leads into it."
          value={landmark}
          set={mark}
        />
      )}
      <button
        className="primary"
        disabled={!valid(repair) || (p.stage === 2 && !valid(landmark))}
        onClick={() =>
          send({
            type: 'plan',
            rehearsal: repair.trim(),
            landmark: landmark.trim() || undefined,
          })
        }
      >
        Save my rehearsal plan
      </button>
    </div>
  );
}

function Away({ project: p, send }: Props) {
  const retry = p.returns?.[0];
  const alone = offline(p);
  const [done, set] = useState(false);
  return (
    <div className="ia-stack">
      {retry && retry.result !== 'clear' ? (
        <>
          <span className="ia-kicker">One thing to revisit</span>
          <blockquote>{retry.change}</blockquote>
          {!alone && <p>{retries[retry.result]}</p>}
        </>
      ) : alone ? (
        <p>
          Learn the whole piece your way. Make and compare two interpretations, solve a
          difficult spot and finish a complete run. Use just the score, your instrument
          and your own notes.
        </p>
      ) : (
        <>
          <p>
            Take this idea through the whole {p.source.kind === 'page' ? 'page' : 'piece'}{' '}
            with the app closed.
          </p>
          <blockquote>{p.rehearsal}</blockquote>
        </>
      )}
      {!alone && (
        <details>
          <summary>Take my rehearsal notes with me</summary>
          <p>
            {p.map?.intent} · {keep(p)}
          </p>
          {p.landmark && <p>Restart · {p.landmark}</p>}
          <button onClick={() => download(card(p), 'My rehearsal.txt')}>
            Download rehearsal notes
          </button>
        </details>
      )}
      {!alone && p.stage < 2 && (
        <details>
          <summary>A simple routine away from the screen</summary>
          <ol>
            <li>
              Mark each change of idea. Find the return, the biggest arrival and a place
              to restart.
            </li>
            <li>
              Learn one short section at a time. Sing the line, find a fingering you can
              repeat and join it to the next section.
            </li>
            <li>Test your fix. Play into the tricky spot and out the other side.</li>
            <li>
              Start from your landmark, then play the whole thing. Keep moving after a
              slip.
            </li>
          </ol>
        </details>
      )}
      <p>
        Take as many days as you need. Come back here after a full run, before your
        next-day check.
      </p>
      <label className="ia-check">
        <input type="checkbox" checked={done} onChange={(e) => set(e.target.checked)} />I
        rehearsed away from the app and played it through.
      </label>
      <button className="primary" disabled={!done} onClick={() => send({ type: 'away' })}>
        Set up my next-day check
      </button>
    </div>
  );
}
const outcomes: [Return['result'], string][] = [
  ['clear', 'I played through, restarted inside the music and heard my intention'],
  ['lost', 'I lost my place or couldn’t restart'],
  ['blurred', 'I played through but the idea didn’t come across'],
  ['help', 'I needed guidance or a demonstration'],
];
function Check({ project: p, send }: Props) {
  const [recall, remember] = useState('');
  const [result, choose] = useState<Return['result']>();
  const independent = offline(p);

  return (
    <div className="ia-stack">
      <p>
        Leave your old notes closed. Use the score alone. Play all the way through, then
        start from somewhere in the middle.
      </p>
      <Line
        label="After playing, what sound did you mean to bring out? Where did you hear it?"
        value={recall}
        set={remember}
      />
      <fieldset className="ia-stack">
        <legend>How did it go without help?</legend>
        {outcomes.map(([value, text]) => (
          <label className="ia-check" key={value}>
            <input
              type="radio"
              name="result"
              checked={result === value}
              onChange={() => choose(value)}
            />
            {independent && value === 'help'
              ? 'I used help to learn or play this piece'
              : text}
          </label>
        ))}
      </fieldset>
      <button
        className="primary"
        disabled={!result || !valid(recall)}
        onClick={() => result && send({ type: 'return', recall, result })}
      >
        {independent ? 'Reflect on my work' : 'Reveal my original idea'}
      </button>
    </div>
  );
}
function Decide({ send }: Props) {
  const [map, edit] = useState(empty);
  return (
    <div className="ia-stack">
      <MapFields after map={map} edit={edit} guide={false} />
      <button
        className="primary"
        disabled={!valid(map.spot, map.first, map.intent)}
        onClick={() => send({ type: 'details', map })}
      >
        Save my interpretation
      </button>
    </div>
  );
}
function Explain({ project: p, send }: Props) {
  const [other, contrast] = useState('');
  const [why, reason] = useState('');
  const [rehearsal, repair] = useState('');
  return (
    <div className="ia-stack">
      <blockquote>{p.map!.first}</blockquote>
      <Line label="Which alternative did you try?" value={other} set={contrast} />
      {valid(other) && !distinct(other, p.map!.first) && (
        <small>Describe the difference between the two readings.</small>
      )}
      <Line label="What convinced you to keep your choice?" value={why} set={reason} />
      <Line label="What problem did you solve and how?" value={rehearsal} set={repair} />
      <button
        className="primary"
        disabled={!valid(why, rehearsal) || !distinct(other, p.map!.first)}
        onClick={() => send({ type: 'alternatives', other, why, rehearsal })}
      >
        Save my reasoning
      </button>
    </div>
  );
}
function Reflect({ project: p, send }: Props) {
  const { result, recall } = p.check!;
  const [change, write] = useState('');
  const [listener, hear] = useState('');
  const independent = offline(p);
  const finish = result === 'clear';
  return (
    <div className="ia-stack">
      <span className="ia-kicker">What you heard today</span>
      <p>{recall}</p>
      {!independent && (
        <>
          <span className="ia-kicker">Your original intention</span>
          <blockquote>
            {p.map?.intent} · {keep(p)}
          </blockquote>
        </>
      )}
      {independent && result === 'help' && (
        <p>
          Keep practising this piece for your journal. The final project needs a new piece
          learned without guidance.
        </p>
      )}
      {!finish && !independent && <p>{retries[result]}</p>}
      <Line
        label={
          finish
            ? 'What will you try on a different score?'
            : 'What will you try before your next check?'
        }
        value={change}
        set={write}
      />
      <details>
        <summary>Add a listener’s words · Optional</summary>
        <Line
          label="Before sharing your intention, ask what they heard and where."
          value={listener}
          set={hear}
        />
      </details>
      <button
        className="primary"
        disabled={!valid(change)}
        onClick={() =>
          send({ type: 'reflect', change, listener: listener.trim() || undefined })
        }
      >
        {finish ? 'Save to my voice journal' : 'Plan another try'}
      </button>
    </div>
  );
}
export function Session({
  project,
  send,
  now,
  latest,
}: {
  project: Project;
  send: Send;
  now: number;
  latest?: Project;
}) {
  const props = { project, send };
  switch (stepOf(project, now)) {
    case 'map':
      return <MapScore {...props} latest={latest} />;
    case 'first':
    case 'second':
      return <RecordPhrase {...props} />;
    case 'contrast':
      return <Contrast {...props} />;
    case 'listen':
      return <Pair {...props} />;
    case 'plan':
      return <Rehearse {...props} />;
    case 'away':
      return <Away {...props} />;
    case 'wait':
      return (
        <div className="ia-stack">
          <p>
            Your run is saved. On another day, play the whole thing without warming it up.
            Then restart from inside the music. Your notes will stay hidden until you
            reflect.
          </p>
          <a className="action primary" href="#/path">
            Done for today
          </a>
        </div>
      );
    case 'details':
      return <Decide {...props} />;
    case 'alternatives':
      return <Explain {...props} />;
    case 'reflect':
      return <Reflect {...props} />;
    case 'return':
      return <Check {...props} />;
  }
}
