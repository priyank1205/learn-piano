import type { ClipNote } from '../audio/index.ts';
import { Rehearsal } from '../daily/music.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import type { NormalizedEvent } from '../midi.ts';
import { keyName } from '../theory.ts';
import { measure, slips, type Observations } from './diagnosis.ts';
import type { Step } from './lesson.ts';
export type Result = {
  notes: ClipNote[];
  heard: Observations;
  miss?: string;
  missedAt?: number;
};

// A turn belongs to one input, one MIDI channel and one copy of the phrase.
// Stop on release. A correction, extra strike or incomplete chord is never
// an unaided success, even if all required keys eventually sounded.
export class CoachingTurn {
  readonly hand = new Rehearsal();
  readonly steps: Step[];
  readonly blind: boolean;
  readonly screen: boolean;
  private readonly port?: string;
  private channel?: number;
  private readonly events: NormalizedEvent[] = [];
  private finished = false;
  private error?: string;
  private at?: number;
  message = '';
  constructor(steps: Step[], screen: boolean, blind: boolean, port?: string) {
    this.steps = steps;
    this.screen = screen;
    this.blind = blind;
    this.port = port;
  }
  pedal(e: NormalizedEvent) {
    if (
      !this.screen &&
      !this.finished &&
      e.portId === this.port &&
      e.type === 'cc' &&
      e.cc?.num === 64
    )
      this.events.push(e);
  }
  play(input: KeyInput): Result | undefined {
    const { screen, hand, steps, blind } = this;
    const { event, down, pitch, ts } = input;
    if (this.finished) return;
    if (!screen) {
      if (!event || !this.port || event.portId !== this.port || event.type === 'cc')
        return;
      if (down) this.channel ??= event.channel;
      if (event.channel !== this.channel) return;
      this.events.push(event);
    } else if (event) return;
    const next = steps[hand.cursor];
    if (next) {
      const double = down && next.keys.length > 1 && hand.selected.includes(pitch);
      const advanced = hand.play(input, next, screen, !blind, true, next.held);
      if (advanced) this.message = '';
      else if (down && !next.keys.includes(pitch)) {
        this.message = blind
          ? 'Let go and try the phrase again.'
          : 'Heard ' +
            keyName(pitch) +
            '. Try ' +
            next.keys.map(keyName).join(' + ') +
            '.';
      }
      const partial = !screen && !hand.held.size && hand.selected.length > 0;
      if (double || partial) {
        this.at ??= hand.cursor;
        this.error ??=
          'Place ' + next.keys.map(keyName).join(' + ') + ' together once. Then let go.';
        this.message = this.error;
      }
    } else if (down) {
      this.error ??=
        'An extra ' + keyName(pitch) + ' sounded at the end. Try a clean stop.';
      hand.record(input, false);
    } else hand.release(pitch, ts);
    if (
      hand.held.size ||
      (hand.cursor < steps.length && !this.error && !(blind && hand.corrections))
    )
      return;
    this.finished = true;
    const { notes } = hand.take();
    const slip = slips(steps, notes, hand.targets);
    const miss = slip
      ? 'At change ' +
        (slip.at + 1) +
        ' I heard ' +
        slip.played!.map(keyName).join(' + ') +
        '. Look for ' +
        steps[slip.at]!.keys.map(keyName).join(' + ') +
        '.'
      : this.error;
    const heard =
      screen || miss
        ? {}
        : measure(
            steps,
            notes,
            hand.targets,
            this.events.filter((e) => e.channel === this.channel)
          );
    return { notes, miss, missedAt: slip?.at ?? this.at, heard };
  }
}
