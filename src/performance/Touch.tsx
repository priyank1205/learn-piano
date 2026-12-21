import type { Entry } from '../portfolio/model.ts';
import { articulation } from './sound.ts';
export default function Touch({ current }: { current: Entry }) {
  const result = articulation(current);
  if (!result) return null;
  return (
    <details className="pf-panel train-touch">
      <summary>Articulation & pedal · MIDI</summary>
      <p>
        {result.timing ?? 'Try a few single notes in succession to check how they join.'}{' '}
        {result.detail}
      </p>
      <p>
        {result.pedal ??
          'No sustain messages captured. Listen for a clean change of harmony in an audio recording.'}
      </p>
      <small>
        Key release timing describes the keys alone. Sound can ring on under pedal. MIDI
        playback here uses key lengths.
      </small>
    </details>
  );
}
