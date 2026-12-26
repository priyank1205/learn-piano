import { Rehearsal } from '../daily/music.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { limit, playable, type Take } from './plan.ts';

// Free time, including overlapping notes and releases. One port and channel
// for the entire phrase. A second controller must never make it into a take.
export class Phrase {
  readonly hand = new Rehearsal();
  readonly start: number;
  readonly port?: string;
  private channel?: number;
  private closed = false;
  constructor(start: number, port?: string) {
    this.start = start;
    this.port = port;
  }
  push(input: KeyInput) {
    const { pitch, ts, down, event } = input;
    if (this.closed || ts < this.start || pitch < 21 || pitch > 108) return;
    if (this.port) {
      if (!event || event.type === 'cc' || event.portId !== this.port) return;
      if (down) this.channel ??= event.channel;
      if (this.channel !== event.channel) return;
    } else if (event) return;
    if (!down && !this.hand.held.has(pitch)) return;
    if (ts - this.start > 90000 || (down && this.hand.attacks.length >= limit))
      return 'long';
    if (down && this.hand.held.has(pitch)) this.hand.release(pitch, ts);
    this.hand.record(input, false);
    return 'saved';
  }
  get ready() {
    return !this.closed && this.hand.attacks.length >= 2 && this.hand.held.size === 0;
  }
  finish(): Take | undefined {
    if (!this.ready) return;
    this.closed = true;
    const take: Take = {
      mode: this.port ? 'midi' : 'screen',
      notes: this.hand.take().notes,
    };
    return playable(take) ? take : undefined;
  }
}
