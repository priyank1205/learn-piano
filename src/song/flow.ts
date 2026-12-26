import { graded, slips, type Signal } from '../teaching/diagnosis.ts';
import { evenLean } from '../grade/tendency.ts';
import { freeTrace, timedTrace } from '../portfolio/capture.ts';
import { Rehearsal } from '../daily/music.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { gradeSequence, buildGrid } from '../grade/sequence.ts';
import { DEFAULT_TOLERANCES, type DrillInstance } from '../grade/types.ts';
import type { NormalizedEvent } from '../midi.ts';
import {
  accuracy,
  hesitation,
  indexOfStep,
  hiddenStart,
  wholeRun,
  passage,
  type Assignment,
} from './mastery.ts';
import { outcome } from './outcome.ts';
import { original, piece, type SongId } from './catalog.ts';
import { barOf, finale, score, type SongPerformance, type Step } from './score.ts';

export function changeAt(steps: Step[], index: number) {
  const start = Math.max(0, index - 1);
  return steps.slice(start, start + 2);
}

export function timedSpec(
  bpm: number,
  gridStartMs: number,
  splitPoint: number,
  steps = score()
): DrillInstance {
  return {
    itemId: steps[0]!.song,
    drillId: 'song',
    nodeIds: [],
    expected: {
      tempoBpm: bpm,
      events: steps.map((s) => ({ atBeat: s.at - steps[0]!.at, pitches: s.keys })),
    },
    constraints: { splitPoint },
    grading: { graderId: 'sequence', pass: { noteAccuracy: accuracy } },
    promptReadyAt: gridStartMs,
    gridStartMs,
  };
}

export type Result = 'part' | 'change' | 'performance' | 'incomplete';
type Clock = { kind: 'demo' | 'pulse' | 'timed' | 'ring'; start: number; end: number };
export class SongFlow {
  song: SongId;
  stage: number;
  bpm: number;
  preview: boolean;
  steps: Step[];
  hand = new Rehearsal();
  guides = true;
  isolated = false;
  singleBar = false;
  ready = false;
  paused = false;
  misses = 0;
  wrong?: number;
  clock?: Clock;
  result?: Result;
  performance?: SongPerformance;
  teachingCue?: Signal;
  task?: Assignment;
  revealed = false;
  helped = false;
  private clue?: number;

  get hidden() {
    return !!this.task && hiddenStart(this.task.kind) && !this.revealed;
  }
  get attempt() {
    if (!this.task || !this.performance) return;
    return outcome(
      { ...this.task, bpm: this.bpm },
      { ...this.performance, trouble: this.performance.trouble ?? this.clue },
      this.result === 'performance',
      this.helped,
      this.preview
    );
  }
  train(task: Assignment) {
    this.song = task.song ?? this.song;
    this.task = { ...task, song: this.song };
    this.bpm = task.bpm;
    this.helped = false;
    this.clue = undefined;
    this.revealed = false;
    this.open(finale);
    this.steps = passage(this.task);
    if (task.kind === 'Connect' || task.kind === 'Remember') this.ready = false;
    this.guides = task.kind === 'Connect';
  }
  reveal(step?: Step) {
    if (!this.task) return;
    if (step) this.clue ??= indexOfStep(step);
    this.helped = true;
    this.revealed = !this.revealed;
    this.guides = this.revealed;
  }
  heard() {
    if (this.task && hiddenStart(this.task.kind)) this.helped = true;
  }
  private timed?: { spec: DrillInstance; events: NormalizedEvent[]; from: number };
  private adapted = false;
  private returnToFinale = false;

  constructor(stage: number, bpm: number, preview: boolean, song: SongId = original) {
    this.song = song;
    this.preview = preview;
    this.stage = stage;
    this.bpm = bpm;
    this.steps = score(stage, song);
    this.open(stage);
  }
  get piece() {
    return piece(this.song);
  }
  get full() {
    return this.stage === finale;
  }
  // The pickup fills the last beat of the count-in bar. An isolated
  // bass part starts on beat one and still gets a full count-in.
  get pickupBeats() {
    return Math.max(0, -this.steps[0]!.at);
  }
  get countInBeats() {
    return this.piece.meter - this.pickupBeats;
  }
  get beatMs() {
    return 60000 / this.bpm;
  }
  get target() {
    return this.steps[this.hand.cursor];
  }
  get performing() {
    return this.full && !this.ready && !this.isolated;
  }
  get phrase() {
    return Math.floor(this.stage / 3);
  }
  get waiting() {
    return this.paused || this.ready || !!this.result || this.clock?.kind === 'demo';
  }

  private reset(steps: Step[]) {
    this.steps = steps;
    this.hand = new Rehearsal();
    this.misses = 0;
    this.wrong = undefined;
    this.clock = undefined;
    this.timed = undefined;
    this.result = undefined;
    this.performance = undefined;
    this.teachingCue = undefined;
  }
  open(stage: number) {
    this.stage = stage;
    this.reset(score(stage, this.song));
    this.adapted = false;
    this.returnToFinale = false;
    this.isolated = false;
    this.singleBar = false;
    this.guides = !this.full && stage % 3 !== 2;
    this.ready = this.full;
  }
  setClock(clock?: Clock) {
    this.clock = clock;
  }
  beginPulse(start: number, length: number) {
    const guides = this.guides;
    this.open(this.stage);
    this.guides = guides;
    this.clock = { kind: 'pulse', start, end: start + length * this.beatMs };
  }
  beginWalkthrough(now: number) {
    this.hand.suspend(now);
    this.guides = true;
    if (this.task) this.helped = true;
  }
  toggleGuides() {
    this.guides = !this.guides;
  }
  pause() {
    this.clock = undefined;
    if (this.task && this.performing) this.train({ ...this.task, bpm: this.bpm });
    else if (this.performing) this.open(finale);
    this.paused = true;
    this.hand.held.clear();
    this.hand.selected = [];
  }
  resume() {
    this.paused = false;
  }
  adjust(amount: number) {
    this.bpm = Math.min(84, Math.max(36, this.bpm + amount));
  }
  // A direct jump to the second bar must not award the entire phrase.
  fromBar(bar: number, side: 'left' | 'right') {
    this.open(Math.floor((bar - 1) / 2) * 3 + (side === 'left' ? 1 : 0));
    if (bar % 2 === 1) return;
    this.isolated = true;
    this.singleBar = true;
    this.reset(this.steps.filter((step) => barOf(step) === 1));
  }
  isolate(index: number) {
    this.returnToFinale = this.full;
    this.isolated = true;
    this.ready = false;
    this.guides = true;
    this.adapted = true;
    this.adjust(-6);
    this.reset(changeAt(this.steps, index));
  }
  next() {
    if (this.result === 'change') {
      this.isolated = false;
      this.singleBar = false;
      if (this.returnToFinale) this.open(finale);
      else this.reset(score(this.stage, this.song));
    } else if (this.result === 'part') this.open(this.stage + 1);
  }
  start(gridStartMs?: number, splitPoint = 60, steps = score(finale, this.song)) {
    this.open(finale);
    this.steps = this.task ? passage(this.task) : steps;
    steps = this.steps;
    this.ready = false;
    if (gridStartMs === undefined || this.preview) return;
    const spec = timedSpec(this.bpm, gridStartMs, splitPoint, steps);
    const { reachMs } = buildGrid(spec, DEFAULT_TOLERANCES);
    this.timed = { spec, events: [], from: gridStartMs - reachMs };
    this.clock = {
      kind: 'timed',
      start: gridStartMs,
      end: gridStartMs + steps.reduce((n, s) => n + s.duration, 0) * this.beatMs,
    };
  }

  /** The timed run always keeps moving. Only the shared sequence grader
   * compares attacks with the Transport grid, once, after the last bar. */
  finishTimed() {
    if (!this.timed) return;
    const { events, spec } = this.timed;
    const { perEvent, correct } = gradeSequence(events, spec);
    const hits = perEvent.filter((e) => ['on-time', 'late', 'early'].includes(e.status));
    for (const pitch of this.hand.held) this.hand.release(pitch, this.clock!.end);
    const take = this.hand.take();
    const errors = perEvent.filter((e) => e.status !== 'on-time');
    take.corrections = errors.length;
    const miss =
      errors.find((e) => e.status === 'wrong' || e.status === 'missing') ?? errors[0];
    const position =
      miss?.index === -1
        ? this.steps.findLastIndex(
            (s) =>
              this.clock!.start + (s.at - this.steps[0]!.at) * this.beatMs <=
              miss.onsetTs!
          )
        : miss?.index;
    const trouble =
      position === undefined
        ? undefined
        : indexOfStep(this.steps[Math.max(0, position)]!);
    this.teachingCue = graded(miss, evenLean(perEvent), Math.max(0, position ?? 0));
    this.performance = {
      take,
      timed: true,
      trace: timedTrace(
        this.steps.map((s) => ({
          ...s,
          at: s.at - this.steps[0]!.at,
          bar: barOf(s) + 1,
        })),
        perEvent,
        events,
        this.clock!.start,
        this.bpm
      ),
      correct,
      issue: miss
        ? miss.status === 'early' || miss.status === 'late'
          ? miss.status
          : 'notes'
        : undefined,
      onTime: perEvent.length - errors.length,
      trouble,
    };
    // Silence or a fragment shouldn't become a saved performance.
    const playedBars = new Set(
      perEvent
        .filter((e) => e.index >= 0 && e.onsetTs !== null)
        .map((e) => barOf(this.steps[e.index]!))
    );
    this.result =
      playedBars.size ===
        (this.task && !wholeRun(this.task.kind) ? 2 : this.piece.bars.length) &&
      hits.length >= this.steps.length / 2
        ? 'performance'
        : 'incomplete';
    this.timed = undefined;
    this.clock = undefined;
  }

  finishFree() {
    if (this.clock?.kind !== 'ring') return;
    for (const pitch of this.hand.held) this.hand.release(pitch, this.clock.end);
    const take = this.hand.take();
    const pause = hesitation(take, this.steps);
    this.teachingCue =
      slips(this.steps, take.notes, this.hand.targets) ??
      (pause === undefined
        ? undefined
        : {
            at: this.steps.findIndex((s) => indexOfStep(s) === pause) + 1,
            kind: 'pulse',
            evidence:
              'There was a longer pause here. If you meant it, keep it. Otherwise try the rhythm alone.',
          });
    this.performance = {
      take,
      timed: false,
      trace: freeTrace(
        this.hand,
        this.steps.map((s) => ({ ...s, bar: barOf(s) + 1 })),
        take
      ),
      issue: take.corrections ? 'notes' : pause !== undefined ? 'pause' : undefined,
      trouble: take.corrections ? indexOfStep(this.steps[this.hand.lastMiss]!) : pause,
    };
    this.clock = undefined;
    this.result = 'performance';
  }

  key(input: KeyInput) {
    if (this.waiting) return;
    if (this.clock?.kind === 'ring') {
      if (!input.down) this.hand.release(input.pitch, input.ts);
      if (!this.hand.held.size) this.finishFree();
      return;
    }
    if (this.timed) {
      if (!input.event || input.ts < this.timed.from || input.ts > this.clock!.end)
        return;
      this.timed.events.push(input.event);
      this.hand.record(input, this.guides);
      return;
    }
    if (this.clock?.kind === 'pulse' && input.ts < this.clock.start) return;
    const target = this.target;
    if (!target) return;
    if (!this.hand.play(input, target, this.preview, this.guides, true)) {
      if (input.down && !target.keys.includes(input.pitch)) {
        this.wrong = input.pitch;
        if (!this.hidden) this.guides = true;
        if (++this.misses >= 2 && !this.isolated && !this.full)
          this.isolate(this.hand.cursor);
      }
      return;
    }
    this.wrong = undefined;
    this.misses = 0;
    if (this.target) return;
    // Keep the remaining clicks under the last held note. The view advances
    // only after this bar has sounded, even on a two-note bass part.
    if (this.clock?.kind !== 'pulse') this.clock = undefined;
    if (this.isolated) {
      this.result = 'change';
    } else if (this.full) {
      this.clock = {
        kind: 'ring',
        start: input.ts,
        end: input.ts + target.duration * this.beatMs,
      };
    } else {
      if (
        this.hand.corrections === 0 &&
        !this.adapted &&
        this.bpm < this.piece.tempo &&
        this.stage % 3 === 2
      )
        this.adjust(Math.min(6, this.piece.tempo - this.bpm));
      this.result = 'part';
    }
  }
}
