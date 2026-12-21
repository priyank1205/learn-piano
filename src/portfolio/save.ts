import { clipLength } from '../daily/music.ts';
import { store } from '../store/index.ts';
import type { Recording } from './Recorder.tsx';
export async function keepRecording({ performance: p, events, started }: Recording) {
  if (!p.take.notes.length) throw new Error('No notes');
  if (p.source === 'screen') {
    const state = store.settings.portfolio;
    const sketches = [...(state?.sketches ?? []).filter((t) => t.id !== p.id), p];
    return store.writeSettings({ portfolio: { ...state, sketches } });
  }
  if (!events.some((e) => e.type === 'on')) throw new Error('No MIDI');
  return store.saveStudy(
    {
      key: 'portfolio/' + p.id,
      ts: p.ts,
      ms: p.timed
        ? Math.max(0, events.at(-1)!.ts - started)
        : Math.round(1000 * clipLength(p.take.notes)),
      mode: p.timed ? 'timed' : p.take.assisted ? 'guided' : 'independent',
      result: 'practice',
      performance: p,
    },
    events,
    started
  );
}
