import { useState } from 'react';
import { store } from '../store/index.ts';
import type { DiplomaState } from './plan.ts';
export function useSave() {
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  async function save(changes: DiplomaState) {
    if (busy) return false;
    fail(false);
    wait(true);
    try {
      await store.writeSettings({ diploma: { ...store.settings.diploma, ...changes } });
      return true;
    } catch {
      fail(true);
      return false;
    } finally {
      wait(false);
    }
  }
  return {
    save,
    busy,
    error: error && (
      <p role="alert">Couldn’t save. Your entry is still here. Please try again.</p>
    ),
  };
}
