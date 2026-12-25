import { store } from '../store/index.ts';
import type { Project, Entry } from './plan.ts';
export async function update(p: Project, entry?: Entry, active?: boolean) {
  const state = store.settings.live;
  const projects = [p, ...(state?.projects ?? []).filter((v) => v.key !== p.key)];
  const entries = entry
    ? [
        entry,
        ...(state?.entries ?? []).filter((n) => n.ts !== entry.ts || n.key !== entry.key),
      ]
    : state?.entries;
  await store.writeSettings({
    live: {
      ...state,
      current: p.key,
      projects,
      entries,
      active: active ?? state?.active,
    },
  });
}
