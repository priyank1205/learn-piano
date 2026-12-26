import type { KeyInput } from '../first/Instrument.tsx';
import { Capture } from '../improv/take.ts';
import { Rehearsal } from '../daily/music.ts';
import { timedSpecification } from '../curriculum/check.ts';
import { measure } from '../teaching/diagnosis.ts';
import { gradeSet } from '../grade/set.ts';
import type { Settings } from '../store/types.ts';
import type { NormalizedEvent } from '../midi.ts';
import { tempo, type Take, type Passage } from './music.ts';

export type Mode = 'echo' | 'short' | 'sing' | 'sketch' | 'live';
export const pulse = 60000 / tempo;
export class Line {
  readonly p: Passage;
  readonly mode: Mode;
  readonly port?: string;
  readonly hand = new Rehearsal();
  readonly capture = new Capture();
  readonly strikes: NormalizedEvent[] = [];
  readonly start: number;
  private channel?: number;
  private closed = false;
  private unreliable = false;
  constructor(p: Passage, mode: Mode, start: number, port?: string) {
    this.p = p;
    this.mode = mode;
    this.port = port;
    this.start = start;
  }
  get count() {
    return this.hand.attacks.length;
  }
  push(input: KeyInput) {
    if (this.closed || input.ts < this.start || input.pitch < 21 || input.pitch > 108)
      return;
    const { event, down, pitch } = input;
    if (this.port) {
      if (!event || event.type === 'cc' || event.portId !== this.port) return;
      if (down) this.channel ??= event.channel;
      if (this.channel !== event.channel) return;
      if (event.tsSynthetic) this.unreliable = true;
    } else if (event) return;
    if (this.mode === 'live') {
      // Compare in the original clock before division. The exact end can
      // otherwise round down to 3.999999 beats in a four-beat cycle.
      if (input.ts >= this.start + this.p.length * pulse || (this.count >= 96 && down))
        return;
      this.capture.push(input, (input.ts - this.start) / pulse, this.p.length);
      this.hand.record(input, false);
      return;
    }
    if (!down && !this.hand.held.has(pitch)) return;
    if (down && event) this.strikes.push(event);
    this.hand.record(input, false);
    return !this.hand.held.size && this.count >= this.p.target.length;
  }
  finish(settings: Pick<Settings, 'splitPoint' | 'legatoBandMs'>): Take | undefined {
    if (this.closed) return;
    this.closed = true;
    const live = this.mode === 'live';
    const notes = live
      ? this.capture.finish(this.p.length).notes.map((n) => ({
          pitch: n.pitch,
          at: (n.beat * pulse) / 1000,
          duration: (n.length * pulse) / 1000,
        }))
      : this.hand.take().notes;
    if (!notes.length) return;
    const take: Take = {
      notes,
      timed: live,
      screen: !this.port,
      unreliable: this.unreliable,
    };
    if (this.port && !live && this.mode !== 'sketch') {
      // Independent, untimed single-note prompts use the existing set grader.
      take.matched =
        this.strikes.length === this.p.target.length &&
        this.strikes.every((event, i) => {
          const study = {
            title: this.p.study.title,
            meter: 4,
            beats: 1,
            steps: [{ at: 0, keys: [this.p.target[i]!] }],
          };
          const spec = timedSpecification(
            study,
            this.p.study.id + '/' + i,
            'musicianship',
            tempo,
            event.ts,
            settings
          );
          return gradeSet([event], {
            ...spec,
            grading: { ...spec.grading, graderId: 'set' },
          }).correct;
        });
    }
    if (this.mode === 'echo' && take.matched) {
      const steps = this.p.target.map((pitch, i) => ({
        keys: [pitch],
        at: this.p.starts[i]!,
      }));
      const observed = measure(
        steps,
        notes,
        steps.map((_, i) => i),
        this.strikes
      );
      take.rhythm = observed.rhythm;
      take.change = observed.slowAt;
    }
    return take;
  }
}
