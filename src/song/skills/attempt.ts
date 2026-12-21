import type { KeyInput } from '../../first/Instrument.tsx';
import type { ClipNote } from '../../audio/index.ts';
import type { Track } from '../../daily/coach.ts';
import type { Evidence } from './progress.ts';
import { name, newEnding, type StudyBar } from './bar.ts';

export class Attempt {
  readonly track: Track;
  readonly study: StudyBar;
  readonly version: number;
  readonly line;
  readonly target: number[];
  cursor = 0;
  misses = 0;
  listens = 0;
  hint = false;
  assisted = false;
  message = '';
  finished = false;
  take: ClipNote[] = [];
  private origin?: number;
  private pausedAt?: number;
  private open = new Map<number, ClipNote>();
  constructor(study: StudyBar, track: Track, version = 0) {
    this.track = track;
    this.study = study;
    this.version = version;
    this.line =
      track === 'reading'
        ? newEnding(study.line, version)
        : track === 'ear'
          ? study.echo
          : study.line;
    this.target =
      track === 'theory' ? study.theory.pitches : this.line.map((n) => n.pitch);
  }
  get next() {
    return this.target[this.cursor];
  }
  get ready() {
    return this.track !== 'ear' || this.listens > 0;
  }
  get canFinish() {
    return this.track === 'improv' && this.take.length >= 2 && !this.finished;
  }
  get feedback() {
    if (this.track === 'theory') return this.study.theory.why;
    if (this.track === 'improv') {
      const shared = this.take.findIndex((note, i) => note.pitch !== this.target[i]);
      if (shared === 0)
        return 'You opened on a different note. Listen to how your answer changes the feel.';
      if (shared > 0)
        return (
          'You kept the opening and changed note ' +
          (shared + 1) +
          '. Listen for where the two lines part ways.'
        );
      return 'You borrowed the opening pitches. Listen for the space between your notes.';
    }
    const pitch = this.target.at(-1)!;
    if (this.track === 'ear')
      return (
        'You found ' +
        this.target.map((p) => name(p, this.study.flats)).join(' · ') +
        '. Sing it once more, then listen for it in the bar.'
      );
    if (this.version)
      return (
        'The new ending lands on ' +
        name(pitch, this.study.flats) +
        '. Compare it with the original below.'
      );
    return this.hint || this.assisted || this.misses
      ? 'You found the line. Try a new ending without the guide.'
      : 'You played each pitch in order. Try reading a different ending.';
  }
  guide() {
    this.hint = !this.hint;
    if (this.hint) this.assisted = true;
    this.message = '';
  }
  hear() {
    this.listens++;
    if (this.track === 'reading' || this.track === 'theory') this.assisted = true;
    this.message = '';
  }
  suspend(ts: number) {
    if (this.track !== 'improv' || this.finished || this.pausedAt !== undefined) return;
    this.release(ts);
    this.pausedAt = ts;
  }
  resume(ts: number) {
    if (this.pausedAt === undefined) return;
    if (this.origin !== undefined) this.origin += ts - this.pausedAt;
    this.pausedAt = undefined;
  }
  private release(ts: number) {
    for (const pitch of this.open.keys()) this.key({ pitch, ts, down: false });
  }
  key({ pitch, ts, down }: KeyInput) {
    if (this.finished || !this.ready || this.pausedAt !== undefined) return;
    if (this.track === 'improv') {
      if (!down) {
        const note = this.open.get(pitch);
        if (note)
          note.duration = Math.min(
            4,
            Math.max(0.08, (ts - this.origin!) / 1000 - note.at)
          );
        this.open.delete(pitch);
        return;
      }
      this.origin ??= ts;
      const at = (ts - this.origin) / 1000;
      if (this.take.length >= 32 || at > 30) {
        this.message = this.canFinish
          ? 'Your reply is ready. Listen back or start again.'
          : 'Start over to record a new reply.';
        return;
      }
      const note = { at, pitch, duration: 0.4 };
      this.take.push(note);
      this.open.set(pitch, note);
      this.message = '';
      return;
    }
    if (!down) return;
    const expected = this.next!;
    if (expected !== pitch) {
      this.misses++;
      const delta = expected - pitch;
      this.message =
        name(pitch, this.study.flats) +
        ' was ' +
        (Math.abs(delta) === 12
          ? 'an octave '
          : Math.abs(delta) === 1
            ? 'one half step '
            : '') +
        (delta > 0 ? 'too low. Try higher.' : 'too high. Try lower.');
      return;
    }
    this.message = '';
    this.cursor++;
    this.finished = this.cursor === this.target.length;
  }
  finish(ts: number) {
    if (!this.canFinish) return;
    this.release(ts);
    this.finished = true;
  }
  evidence(ts: number): Evidence | undefined {
    if (!this.finished) return;
    return {
      ts,
      misses: this.misses,
      listens: this.listens,
      helped: this.assisted || !!this.misses,
      ...(this.version ? { fresh: true } : {}),
      ...(this.track === 'improv' ? { take: this.take.map((n) => ({ ...n })) } : {}),
    };
  }
}

export function callAndResponse(call: ClipNote[], reply: ClipNote[]) {
  const end = Math.max(...call.map((n) => n.at + n.duration));
  return [...call, ...reply.map((n) => ({ ...n, at: end + 0.6 + n.at }))];
}
