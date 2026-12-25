import { store } from '../store/index.ts';
import type { Note, State } from './plan.ts';
export async function update(changes: Partial<State>, note?: Note) {
  const current = store.settings.ensemble;
  const ensemble = { ...current, ...changes };
  if (note) ensemble.notes = [note, ...(current?.notes ?? [])];
  await store.writeSettings({ ensemble });
}
