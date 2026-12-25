import type { State } from './plan.ts';
import { store } from '../store/index.ts';

export async function write(patch: Partial<State>) {
  const musicality = store.settings.musicality;
  await store.writeSettings({
    musicality: { ...musicality, expression: { ...musicality?.expression, ...patch } },
  });
}
export const dateOf = (ts: number) =>
  new Date(ts).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
