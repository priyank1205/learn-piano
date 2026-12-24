import { journey } from '../curriculum/progress.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import type { SessionRow, Settings } from '../store/types.ts';
import { setPieces } from './pieces/index.ts';

/** The stages that are built around set pieces. */
export const syllabusStages = syllabus.flatMap((stage, number) =>
  stage.id in setPieces ? [{ stage, number }] : []
);
export const UPPER = syllabusStages[0]!.number;
export const stageOf = (settings: Settings, rows: readonly SessionRow[], now: number) =>
  journey(settings, rows, now).active.number;
