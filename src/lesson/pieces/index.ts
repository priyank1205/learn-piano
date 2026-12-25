import type { CourseId } from '../../song/course/plan.ts';
import type { TaughtPiece } from '../plan.ts';
import { control } from './control.ts';
import { fluency } from './fluency.ts';
import { interpretation } from './interpretation.ts';
import { virtuoso } from './virtuoso.ts';

/** The set pieces of each upper stage, in the order they are learned. */
export const setPieces = { fluency, control, interpretation, virtuoso };
export const taught: TaughtPiece[] = Object.values(setPieces).flat();
export const taughtPiece = (id: string | null | undefined) =>
  taught.find((p) => p.id === id);
export const isTaught = (id: string): id is CourseId => !!taughtPiece(id);
export const pieceUrl = (id: string, section?: string, diploma?: boolean) =>
  '#/piece?id=' +
  id +
  (diploma ? '&diploma' : '') +
  (section ? '&section=' + section : '');
