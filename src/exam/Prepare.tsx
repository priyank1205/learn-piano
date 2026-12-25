import { useState } from 'react';
import { useMidiState } from '../midi.ts';
import { Guide } from '../teaching/Classroom.tsx';
import { prepLinks, techniquePrep } from './prepare.ts';
import type { Paper } from './plan.ts';
function Technique({ stage }: { stage: string }) {
  const device = useMidiState();
  const choices = techniquePrep(stage);
  const [id, set] = useState(() =>
    stage === 'notes' ? '2' : stage === 'shapes' ? choices[2]!.id : choices[0]!.id
  );
  const choice = choices.find((choice) => choice.id === id)!;
  return (
    <>
      <select
        aria-label="Pattern to practise"
        value={id}
        onChange={(e) => set(e.currentTarget.value)}
      >
        {choices.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label} · {c.bpm} bpm
          </option>
        ))}
      </select>
      <Guide
        id={'prep/' + stage + '/' + id}
        preview={!device.connectedInput}
        cue={choice.cue}
        auto={false}
        build={choice.build}
      />
      <small>Start slowly with the lights. Aim for {choice.bpm} bpm on your own.</small>
    </>
  );
}

export default function Prepare({ stage, kind }: { stage: string; kind: Paper }) {
  return (
    <details className="ex-prep">
      <summary>Practise before the paper</summary>
      {kind === 'technique' ? (
        <Technique stage={stage} key={stage} />
      ) : (
        prepLinks(stage, kind).map((link) => (
          <div key={link.href}>
            <p>{link.cue}</p>
            <a className="text-link" href={link.href}>
              Practise · {link.title}
            </a>
          </div>
        ))
      )}
    </details>
  );
}
