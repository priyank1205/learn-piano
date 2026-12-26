import { useState } from 'react';
import {
  diagnosisError,
  diagnosisPlan,
  incomplete,
  issues,
  observations,
  outcomes,
  type DiagnosisEntry,
  type DiagnosisEvent,
  type Issue,
} from './diagnosis.ts';

// One worked example per problem, revealed only on request. The last
// question helps the pianist design a different test after a mismatch.
const examples: Record<Issue, { test: string; repair: string; alternative: string }> = {
  timing: {
    test: 'If finding the pitches causes the rush, tapping the same rhythm on one key at the same tempo should steady it.',
    repair:
      'Count the smallest beat through the turn. On playback, tap along through two entries without adjusting.',
    alternative: 'Does counting the subdivisions aloud change where you rush?',
  },
  coordination: {
    test: 'If fitting the hands together causes the gap, each hand should keep time alone at the same tempo.',
    repair:
      'Play just the beats where both hands meet, then fill the spaces. Check that both hands arrive together twice in the phrase.',
    alternative: 'Which hand, if either, loses time when you play it alone?',
  },
  notes: {
    test: 'If the leap causes the miss, beginning on the landing note should make the rest of the figure secure.',
    repair:
      'Play the departure and landing as a pair, then restore the phrase. Aim for two clean arrivals from different starting points.',
    alternative: 'Can you name the destination accurately before you move?',
  },
  voicing: {
    test: 'If the middle voice hides the tune, leaving out just that voice should let you sing along to the whole melody.',
    repair:
      'Add the middle voice quietly under the tune. On playback, trace the melody through every chord change.',
    alternative: 'Does the tune stay connected when you play it on its own?',
  },
  dynamics: {
    test: 'If you reach full volume too early, starting one shade softer should leave room for the last rise.',
    repair:
      'Play only the first note of each group and shape one long rise. Restore the notes. Check that the peak still lands on the intended beat.',
    alternative: 'Does the phrase still grow if you keep the accompaniment at one level?',
  },
  pedal: {
    test: 'If the pedal holds the old bass too long, playing the same passage without pedal should clear the new harmony.',
    repair:
      'Practise the pedal change with bass notes alone. Add the upper parts and listen for a clean change with no gap.',
    alternative: 'Do any fingers still hold the old harmony when the pedal is up?',
  },
  memory: {
    test: 'If the fingers rely on a run-up, the phrase may work from the start but fail from a middle landmark.',
    repair:
      'Name the bass and sing the opening interval at each landmark. Check two starts in a mixed order, then play through both joins.',
    alternative: 'Does naming the harmony before you start bring the next phrase back?',
  },
  other: {
    test: 'If the lead-in causes a hesitation, starting at the hesitation itself should remove it. Keep the tempo identical.',
    repair:
      'Rebuild the join one beat at a time. Check for a steady beat through the join from two earlier starts.',
    alternative:
      'What else changes just before the sound slips? Can you remove only that detail?',
  },
};
type Props = {
  entries: DiagnosisEntry[];
  guided: boolean;
  pending: boolean;
  send: (event: DiagnosisEvent) => void;
};

function Result<K extends string>({
  options,
  choice,
  choose,
  label,
}: {
  options: Record<K, string>;
  choice?: K;
  choose: (key: K) => void;
  label: string;
}) {
  return (
    <fieldset className="ia-stack">
      <legend>{label}</legend>
      {(Object.keys(options) as K[]).map((k) => (
        <label className="ia-check" key={k}>
          <input
            name="finding"
            type="radio"
            value={k}
            required
            checked={choice === k}
            onChange={() => choose(k)}
          />
          {options[k]}
        </label>
      ))}
    </fieldset>
  );
}

function Step({ entries, guided, pending, send }: Props) {
  const plan = diagnosisPlan(entries);
  const { step, focus, last, prediction, repair, retry } = plan;
  const [issue, select] = useState<Issue>('other');
  const [notes, write] = useState<Record<string, string>>({
    cause:
      last?.type === 'observe' && last.result === 'unclear'
        ? (prediction?.cause ?? '')
        : '',
    criterion: step === 'repair' && retry ? (repair?.criterion ?? '') : '',
  });
  const [observed, observe] = useState<keyof typeof observations>();
  const [outcome, decide] = useState<keyof typeof outcomes>();
  const example = examples[focus?.issue ?? issue];
  const value = (key: string) => notes[key]?.trim() ?? '';
  const field = (key: string, label: string, placeholder?: string) => (
    <label>
      {label}
      <input
        required
        maxLength={360}
        value={notes[key] ?? ''}
        onChange={(e) => write({ ...notes, [key]: e.target.value })}
        placeholder={guided ? placeholder : undefined}
      />
    </label>
  );
  let event: DiagnosisEvent | undefined;
  let fields;
  let action;
  switch (step) {
    case 'locate':
      event = { type: 'locate', issue, spot: value('spot'), symptom: value('symptom') };
      fields = (
        <>
          {guided && (
            <p>{plan.cue} Choose a beat or rehearsal mark you can find again.</p>
          )}
          {field('spot', 'Where in the music?', 'Bar 16, just before the return')}
          {field('symptom', 'What did you hear?', 'The pulse stops before the leap')}
          <label>
            Which part of your playing?
            <select value={issue} onChange={(e) => select(e.target.value as Issue)}>
              {(Object.keys(issues) as Issue[]).map((k) => (
                <option value={k} key={k}>
                  {issues[k]}
                </option>
              ))}
            </select>
          </label>
        </>
      );
      action = 'Save this spot';
      break;
    case 'predict':
      event = {
        type: 'predict',
        cause: value('cause'),
        experiment: value('experiment'),
        expected: value('expected'),
      };
      fields = (
        <>
          <div className="ia-reading">
            <small>
              {plan.spot} · {focus!.symptom}
            </small>
            {retry && last && 'heard' in last && (
              <>
                <span>Last idea · {prediction?.cause}</span>
                {last.result === 'unclear' && (
                  <span>Last test · {prediction?.experiment}</span>
                )}
                <span>What I heard · {last.heard}</span>
              </>
            )}
          </div>
          {guided && (
            <>
              <p>
                Compare the original with one variation. Decide what you expect before you
                play.
              </p>
              <details>
                <summary>{retry ? 'A different question' : 'Show an example'}</summary>
                <p>{retry ? example.alternative : example.test}</p>
              </details>
            </>
          )}
          {field(
            'cause',
            guided ? 'What might be causing this?' : 'What cause did you suspect?'
          )}
          {field(
            'experiment',
            guided
              ? 'What one thing will you change?'
              : 'What did you change for the comparison?'
          )}
          {field(
            'expected',
            guided
              ? 'If you’re right, what will sound different?'
              : 'What did you predict before playing?'
          )}
        </>
      );
      action = guided ? 'Save prediction & test' : 'Save my prediction';
      break;
    case 'observe':
      if (observed) event = { type: 'observe', heard: value('heard'), result: observed };
      fields = (
        <>
          {guided && (
            <p>
              Put the screen aside. Play the same few beats both ways, then come back.
            </p>
          )}
          <div className="ia-reading">
            <small>
              {plan.spot} · {focus!.symptom}
            </small>
            <span>Change · {prediction!.experiment}</span>
            <span>Prediction · {prediction!.expected}</span>
          </div>
          {field('heard', 'What actually changed between the two versions?')}
          <Result
            options={observations}
            choice={observed}
            choose={observe}
            label="What did the comparison tell you?"
          />
        </>
      );
      action = 'Save the comparison';
      break;
    case 'repair':
      event = { type: 'repair', change: value('change'), criterion: value('criterion') };
      fields = (
        <>
          <div className="ia-reading">
            <small>
              {plan.spot} · {prediction!.cause}
            </small>
            {retry && <span>Last repair · {repair!.change}</span>}
            {last && 'heard' in last && <span>{last.heard}</span>}
          </div>
          {guided && (
            <details>
              <summary>How can I check the repair?</summary>
              <p>{example.repair}</p>
            </details>
          )}
          {field(
            'change',
            guided
              ? 'What will you practise for the next two minutes?'
              : 'What did you practise?'
          )}
          {field(
            'criterion',
            guided
              ? 'What will count as success in the phrase?'
              : 'How did you define success before checking?',
            'A sound or action you can check twice'
          )}
        </>
      );
      action = 'Save my repair';
      break;
    case 'rejoin':
      if (outcome) event = { type: 'rejoin', result: outcome, heard: value('heard') };
      fields = (
        <>
          {guided && (
            <>
              <div className="ia-reading">
                <small>
                  {plan.spot} · {repair!.change}
                </small>
                <span>Check · {repair!.criterion}</span>
              </div>
              <p>
                Try the repair. Put your notes away. Begin before the spot, continue into
                the next phrase and listen.
              </p>
            </>
          )}
          {field('heard', 'What did you hear on the run through the join?')}
          <Result
            options={outcomes}
            choice={outcome}
            choose={decide}
            label="Did it meet your test in the phrase?"
          />
        </>
      );
      action = outcome === 'held' ? 'Keep this repair' : 'Save the result';
      break;
    case 'done':
      return null;
  }
  const error = event && diagnosisError(plan, event);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending && event && !error) send(event);
      }}
    >
      <fieldset disabled={pending} className="ia-stack">
        {fields}
        {error && error !== incomplete && <small role="status">{error}</small>}
        <button className="primary" type="submit" disabled={!event || !!error}>
          {action}
        </button>
      </fieldset>
    </form>
  );
}

export default function Diagnosis(props: Props) {
  return <Step key={props.entries.length} {...props} />;
}
