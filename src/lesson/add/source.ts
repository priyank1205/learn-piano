import type { KeyChange, RawNote } from '../auto/raw.ts';

/** One stream of notes in a file: a staff, a track or a channel. */
export interface Line {
  id: string;
  name: string;
  /** Piano, or something that isn’t. */
  piano: boolean;
  /** Times in sixteenths from the first downbeat. */
  notes: Omit<RawNote, 'hand'>[];
}
/** What a file says, before anyone decides which hand plays what. */
export interface Source {
  title: string;
  composer: string;
  time: [number, number];
  /** Quarter notes a minute, when the file gives a speed. */
  tempo?: number;
  keys?: KeyChange[];
  bars?: number;
  lines: Line[];
  /** Repeats were written out, so there are more bars than in print. */
  unfolded?: boolean;
  /** What it couldn’t say, or what had to be changed, in plain words. */
  notes: string[];
}
export const MOST_NOTES = 9000;
