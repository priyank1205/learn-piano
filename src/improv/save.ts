import { store } from '../store/index.ts';
import type { Recording } from './take.ts';
import type { Take } from './path.ts';
import { score } from './score.ts';

export async function saveTake(
  take: Take,
  raw: Recording,
  visit?: string,
  write?: import('../daily/lesson.ts').WriteStudy
) {
  if (!take.notes.length) throw new Error('Empty take');
  const { setup: s, ts } = take;
  if (take.source === 'screen') {
    const state = store.settings.improv;
    await store.writeSettings({
      improv: { ...state, takes: [...(state?.takes ?? []), take] },
    });
    return visit;
  }
  if (!raw.events.some((e) => e.type === 'on')) throw new Error('No MIDI performance');
  const attempt: import('../curriculum/progress.ts').StudyAttempt = {
    key: 'improv/' + s.id,
    ts,
    ms: (score(s).beats * 60000) / s.tempo,
    mode: s.lights ? 'guided' : 'independent',
    result: 'practice',
    improv: take,
  };
  return write
    ? write(attempt, raw.events, raw.started)
    : store.saveStudy(attempt, raw.events, raw.started, visit);
}

export function keepTake(ts: number) {
  const state = store.settings.improv;
  return store.writeSettings({
    improv: { ...state, kept: [...new Set([...(state?.kept ?? []), ts])] },
  });
}
