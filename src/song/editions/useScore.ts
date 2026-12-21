import { use } from 'react';
import { isEdition, loadScore } from './index.ts';

// Short studies, existing scores and browsing use just the local catalogue.
export function useScore(song?: string, full = true) {
  if (full && song && isEdition(song)) use(loadScore(song));
}
