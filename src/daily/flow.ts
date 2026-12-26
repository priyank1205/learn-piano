import {
  sessionTiming,
  handoff,
  type CoachPlan,
  type DailyWork,
  type Outcome,
  type Track,
} from './coach.ts';
import type { Bookmark, Step } from './steps.ts';
import { piece } from '../song/catalog.ts';
import type { Point } from '../song/skills/progress.ts';
import { discovery } from './phrase.ts';
import { studies } from './etudes.ts';
import { session } from '../audio/index.ts';
import { practice } from '../drills/practice.ts';
import { runner } from '../grade/runner.ts';
import type { DrillItem } from '../drills/types.ts';
import { templateForItem } from '../drills/registry.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { noteNameOf } from '../theory.ts';
import { skills } from '../first/profile.ts';
import type { RecallResult, SessionRow } from '../store/types.ts';
import type { Assignment, Attempt } from '../song/mastery.ts';
import type { Target } from '../curriculum/progress.ts';
import type { Recall } from '../journey/plan.ts';
import {
  music,
  warm,
  melody,
  demonstration,
  accompaniment,
  variations,
  Rehearsal,
  takeaway,
  type Focus,
  type Minutes,
  type Take,
  type Cue,
} from './music.ts';

const echoes = [
  [60, 64],
  [64, 62, 60],
  [60, 67, 64],
  [60, 62, 64, 67],
];
type Task = 'original' | 'stretch' | 'pair' | 'rest' | 'echo' | 'recall';
export class DailyFlow {
  minutes: Minutes;
  focus: Focus;
  preview: boolean;
  gentle: boolean;
  alternate: boolean;
  recall?: Recall;
  recalled?: RecallResult;
  assignment?: Assignment;
  musicality?: CoachPlan['musicality'];
  technique?: CoachPlan['technique'];
  study?: Target;
  mastery?: Attempt;
  /** Time spent on earlier studies in this warm-up. */
  private studyMs = 0;
  private usedHelp = false;
  stage = 0;
  activeMs = 0;
  elapsed = 0;
  paused = false;
  extended = false;
  clock = 0;
  private lastAction = 0;
  private feedbackUntil = 0;
  private demoUntil = 0;
  private startAt = 0;
  private lastBeat = -1;
  private barMatches = 0;
  private missedBeat = false;
  private hit = false;
  private reviewMisses = 0;
  private clean = 0;
  private missRun = 0;
  loops = 0;
  private echoIndex = 0;
  private disposed = false;
  private prevMistakes = 0;
  private trouble?: number;
  private reviewing = false;
  readonly coach?: CoachPlan;
  /** Minutes of set pieces to follow this session. */
  after = 0;
  work: DailyWork = { attempts: 0 };
  inLesson = false;
  lessonPaused = false;
  lessonSaving = false;
  private pendingHear = false;
  private pendingReview = false;
  private lessonDone = false;
  private adjustment = 1;
  notation = false;
  question = false;
  private asked = false;
  answer?: number;
  creative = false;
  private rounds = 0;
  private sketch = new Rehearsal();
  private sketchStart = 0;
  get idea() {
    return discovery(this.piece.cues, this.etude?.level);
  }
  get link() {
    const focus =
      this.work.applied?.tracks.at(-1) ??
      (this.work.outcome ? this.work.lesson?.track : undefined);
    if (!focus) return '';
    if (this.etude)
      return {
        reading: 'Read one group ahead. Match the next landing to the staff.',
        ear: 'Hum the highest notes. Then play the whole shape.',
        improv: 'Find the shape first. After a clean round, vary the ending.',
        theory: 'Look for the pattern that connects these notes.',
      }[focus];
    return handoff(focus, this.focus);
  }

  private beforePause: DrillItem | null = null;
  review: DrillItem | null = null;
  task: Task = 'original';
  cues: Cue[] = warm.cues;
  hand = new Rehearsal();
  first: Take | null = null;
  latest: Take | null = null;
  phrases = 0;
  note = '';
  hints = true;
  bpm = 72;
  muted = false;
  constructor(
    minutes: Minutes,
    focus: Focus,
    preview: boolean,
    gentle: boolean,
    alternate = false,
    recall?: Recall,
    assignment?: Assignment,
    study?: Target,
    coach?: CoachPlan
  ) {
    this.coach = coach;
    if (coach?.tune) this.work.tune = coach.tune;
    else this.work.lesson = coach?.pick;
    this.minutes = minutes;
    this.focus = focus;
    this.preview = preview;
    this.gentle = gentle;
    this.assignment = assignment;
    this.musicality = assignment ? undefined : coach?.musicality;
    this.technique = assignment || this.musicality ? undefined : coach?.technique;
    this.study = assignment || this.technique || this.musicality ? undefined : study;
    this.recall = assignment || this.technique || this.musicality ? undefined : recall;
    this.alternate = alternate && (!gentle || !!recall?.alternate);
    this.bpm = coach?.etude?.pace ?? (gentle ? 58 : (coach?.adaptation?.pace ?? 72));
  }

  get etude() {
    return this.coach?.etude && studies.get(this.coach.etude.id);
  }
  get piece() {
    return this.etude ?? (this.alternate ? variations : music)[this.focus];
  }
  private get warmup() {
    return this.etude?.cues.slice(0, 4) ?? warm.cues;
  }
  private get resetKeys() {
    return this.etude
      ? melody(this.cues.slice(0, 2).map((c) => Math.max(...c.keys)))
      : warm.cues.slice(0, 2);
  }
  get budget() {
    const { focus, stages } = sessionTiming(this.minutes, this.coach);
    if (this.inLesson) return focus * 1000;
    if (this.coach?.pick)
      return (
        stages[this.stage]! *
        1000 *
        (this.stage >= 2 && this.stage <= 4 ? this.adjustment : 1)
      );
    return stages[this.stage]! * 1000;
  }
  get done() {
    return this.stage === 5;
  }
  get hearing() {
    return this.clock < this.demoUntil;
  }
  get feedback() {
    return this.feedbackUntil > 0;
  }
  get musicBeat() {
    return Math.floor(((this.clock - this.startAt) * this.bpm) / 60000);
  }
  get beatsPerCue() {
    return this.etude ? 1 : this.focus === 'rhythm' ? 1 : 2;
  }
  get meter() {
    return this.etude && this.cues.length === 3 ? 3 : 4;
  }
  get countIn() {
    return this.stage === 3 && this.musicBeat < 0;
  }
  get cursor() {
    if (this.stage === 3)
      return (
        Math.max(0, Math.floor(this.musicBeat / this.beatsPerCue)) % this.cues.length
      );
    return Math.min(this.hand.cursor, this.cues.length - 1);
  }
  get target() {
    return this.cues[this.cursor]!;
  }
  get summary() {
    if (!this.first && this.work.rehearsal)
      return (
        'You practised bar ' +
        this.work.rehearsal.bar +
        ' of ' +
        piece(this.work.rehearsal.selection.song).title +
        '.'
      );
    if (this.work.musicality && !this.first && !this.work.outcome && !this.work.applied)
      return 'You explored “' + this.work.musicality.title + '”.';
    if (this.work.technique?.rest)
      return 'Rest your hands. You can listen to a recording instead.';
    if (
      this.work.technique &&
      !this.first &&
      !this.latest &&
      !this.work.outcome &&
      !this.work.applied
    )
      return 'You practised “' + this.work.technique.title + '”.';
    if (!this.first && !this.latest && this.work.outcome && this.work.tune)
      return 'You played “' + this.work.tune.title + '”.';
    if (!this.first && !this.latest && this.work.outcome && this.work.lesson)
      return 'You worked on “' + this.work.lesson.title + '”.';
    if (!this.first && !this.latest && this.work.applied) {
      const { song, bar } = this.work.applied.point;
      return 'You explored bar ' + bar + ' of ' + piece(song).title + '.';
    }
    return takeaway(
      this.first,
      this.latest,
      this.phrases > 0,
      this.focus,
      this.etude?.cues
    );
  }
  get nextVariation() {
    if (this.etude) return false;
    return this.first && this.latest?.corrections === 0
      ? !this.alternate
      : this.alternate;
  }
  get nextTip() {
    if (this.work.technique?.rest)
      return 'Return when comfortable. Seek professional advice if pain persists.';
    if (this.work.outcome && this.work.tune)
      return this.work.outcome === 'pass'
        ? 'Play “' + this.work.tune.title + '” for someone, or just for yourself.'
        : 'Pick “' + this.work.tune.title + '” up again where you stopped.';
    if (this.work.outcome === 'retry' && this.work.lesson)
      return (
        'Revisit “' + this.work.lesson.title + '” slowly before trying a fresh example.'
      );
    if (this.work.rehearsal) {
      const t = this.work.rehearsal;
      if (t.kind === 'memory')
        return t.clean && !t.assisted
          ? 'Return for your next scheduled recall.'
          : 'Try the first bar without a hint next time.';
      return t.clean
        ? 'Put the change back in the whole passage.'
        : 'Listen to the join in bar ' + t.bar + ' and try it more slowly.';
    }
    if (this.work.insight === 'helped') return this.idea.tryNext;
    if (this.work.applied)
      return 'Try the same change in the full phrase, then check it without guides.';
    if (
      (this.work.outcome === 'pass' || this.work.outcome === 'kept') &&
      this.coach?.adaptation
    )
      return 'Try it in ' + this.coach.adaptation.work + '.';
    if (this.etude && this.latest) {
      if (this.trouble !== undefined) {
        const landing = this.etude.cues[this.trouble]!.label;
        return this.trouble === 0
          ? 'Set the first keys before you start. Find ' + landing + '.'
          : 'Slow down at move ' +
              (this.trouble + 1) +
              ' (' +
              landing +
              '). Practise the change into it.';
      }
      if (this.latest.assisted)
        return 'Play “' + this.etude.title + '” once with lights, then try without.';
      if (this.etude.full !== this.etude.id)
        return 'Bring the two groups back together at an easy pace.';
    }
    if (!this.first || !this.latest)
      return 'Try “' + this.piece.title + '” again at your own pace.';
    return this.latest.corrections ? this.piece.tip : this.piece.next;
  }

  recordRehearsal(log: NonNullable<DailyWork['rehearsal']>) {
    if (this.disposed || !this.inLesson) return;
    this.work.rehearsal = log;
    this.phrases++;
    if (!this.preview) practice.saveDaily(this.details());
  }
  recordBar(point: Point, track: Track) {
    if (this.disposed || !this.inLesson) return;
    const tracks = this.work.applied?.tracks ?? [];
    this.work.applied = { point, tracks: [...tracks.filter((t) => t !== track), track] };
    this.phrases++;
    if (!this.preview) practice.saveDaily(this.details());
  }
  recordLesson(result: Outcome) {
    if (this.disposed || !this.inLesson) return;
    if (result !== 'kept') this.work.attempts++;
    this.work.outcome = result;
    if (!this.preview) practice.saveDaily(this.details());
  }
  leaveLesson(now: number) {
    if (!this.inLesson || this.done) return;
    this.inLesson = false;
    this.lessonPaused = false;
    this.lessonDone = true;
    this.clock = this.lastAction = now;
    // Keep time for a final take even if a course activity went long.
    // Never stretch the later stages to penalise a manual skip.
    const { focus, stages } = sessionTiming(this.minutes, this.coach);
    const unused =
      this.work.outcome || this.work.applied || this.work.rehearsal
        ? Math.max(0, focus * 1000 - this.elapsed)
        : 0;
    const phraseMs = stages.slice(2, 5).reduce((sum, seconds) => sum + seconds * 1000, 0);
    const timeLeft = this.minutes * 60000 - stages[5]! * 1000 - this.activeMs;
    this.adjustment = Math.max(
      0.25,
      Math.min(1 + unused / phraseMs, timeLeft / phraseMs)
    );
    this.next();
  }
  resetPracticeClock(now: number) {
    this.clock = this.lastAction = now;
  }
  lessonActivity(now: number) {
    this.lastAction = now;
  }
  showStaff() {
    this.notation = !this.notation;
    this.lastAction = this.clock;
  }
  answerIdea(answer: number) {
    if (!this.question || this.answer !== undefined) return;
    this.lastAction = this.clock;
    this.answer = answer;
    this.work.insight = answer === this.idea.answer ? 'first' : 'helped';
    if (!this.preview) practice.saveDaily(this.details());
  }
  returnToPhrase() {
    this.lastAction = this.clock;
    this.question = false;
    this.stopSound();
    this.demoUntil = 0;
    this.hints = true;
    this.setPhrase(this.piece.cues);
    this.notation = true;
  }
  begin(now: number, resume?: Step) {
    this.clock = this.lastAction = now;
    if (resume !== undefined) {
      this.alternate = this.coach?.alternate ?? this.alternate;
      this.assignment =
        this.technique =
        this.musicality =
        this.study =
        this.recall =
          undefined;
      this.hints = true;
      if (resume === 'lesson' && (this.work.lesson || this.work.tune)) {
        this.stage = 1;
        this.inLesson = true;
        return;
      }
      const stage = resume === 'lesson' ? 2 : resume;
      if (stage >= 2) {
        this.work = { attempts: 0 };
        this.lessonDone = true;
      }
      this.stage = stage - 1;
      this.next();
      return;
    }
    if (this.recall) {
      this.hints = this.usedHelp = this.gentle || !!this.recall.guided;
      this.setPhrase(this.recall.cues, 'recall');
    } else this.setPhrase(this.warmup);
  }

  /** The song owns the keyboard and musical clock during this warm-up.
   * Save it with this session, without issuing a second practice visit. */
  recordSong(work: Attempt, activeMs: number) {
    if (!this.assignment || this.mastery || this.done) return;
    this.mastery = work;
    this.phrases++;
    this.elapsed = this.activeMs = activeMs;
    if (!this.preview) practice.saveDaily(this.details());
  }
  continueMusic(now: number, ms: number, saved: boolean) {
    if (!this.musicality) return;
    if (saved)
      this.work.musicality = { id: this.musicality.id, title: this.musicality.title };
    this.musicality = undefined;
    this.continueAfterStudy(now, ms);
    if (!this.preview && saved) practice.saveDaily(this.details());
  }
  continueTechnique(now: number, ms: number, rest = false) {
    if (!this.technique) return;
    if (ms > 0 || rest)
      this.work.technique = { id: this.technique.id, title: this.technique.title, rest };
    this.technique = undefined;
    this.continueAfterStudy(now, ms);
    if (rest) this.finish();
    else if (!this.preview && ms > 0) practice.saveDaily(this.details());
  }
  /** A short study often passes in under a minute. The next one in the same
   * lesson can follow while the warm-up still has room. */
  get following(): Target | undefined {
    if (!this.study || this.gentle || this.studyMs > 60000) return;
    const { lesson, index } = this.study;
    return index + 1 < lesson.studies.length ? { lesson, index: index + 1 } : undefined;
  }
  nextStudy(ms: number, next = this.following) {
    if (!next) return;
    this.studyMs += ms;
    this.study = next;
  }
  continueAfterStudy(now: number, ms: number) {
    this.study = undefined;
    this.activeMs = this.elapsed = this.studyMs + ms;
    // Let the warm-up release the piano before arming a timed review.
    this.clock = this.lastAction = now;
    this.pendingReview = !!this.coach;
  }
  continueDaily(now: number) {
    this.assignment = undefined;
    this.clock = this.lastAction = now;
    if (this.coach) this.pendingReview = true;
    else if (this.elapsed >= this.budget) this.next();
  }
  private finishRecall(completed: boolean) {
    const { sourceId, skill, alternate } = this.recall!;
    const outcome = !completed
      ? 'retry'
      : this.usedHelp || this.hand.corrections
        ? 'guided'
        : 'independent';
    this.recalled = {
      etude: this.recall!.etude,
      sourceId,
      skill,
      alternate,
      outcome,
      ...(this.recall!.song ? { song: this.recall!.song } : {}),
    };
    if (
      outcome !== 'independent' &&
      !this.recall?.guided &&
      !this.gentle &&
      (this.focus !== 'keys' || skill === 'keys')
    ) {
      if (!this.etude) {
        this.focus = skill;
        this.alternate = alternate;
      }
      this.bpm = Math.min(64, this.bpm);
    }
    this.note =
      outcome === 'independent'
        ? 'You remembered that from last time.'
        : completed
          ? 'You found it. Let’s warm up.'
          : 'Let’s start with two familiar notes.';
    this.feedbackUntil = this.clock + 1600;
    if (!this.preview && completed) practice.saveDaily(this.details());
  }

  /** Between frames we keep time in the performance clock domain, like input.
   * A hidden tab is paused explicitly, never charged a session on return. */
  tick(now: number) {
    if (
      this.musicality ||
      this.technique ||
      this.study ||
      this.assignment ||
      this.paused ||
      this.done ||
      this.disposed
    )
      return;
    if (this.inLesson) {
      const delta = now - this.clock;
      if (
        !this.lessonPaused &&
        delta > 0 &&
        delta < 5000 &&
        now - this.lastAction < 45000
      ) {
        this.elapsed += delta;
        this.activeMs += delta;
      }
      this.clock = now;
      return;
    }
    if (this.pendingReview) {
      this.next();
      return;
    }
    if (this.pendingHear) {
      this.pendingHear = false;
      this.hear();
    }
    if (now - this.lastAction > 45000 || now - this.clock > 5000) {
      this.pause();
      return;
    }
    const delta = Math.max(0, now - this.clock);
    this.clock = now;
    this.activeMs += delta;
    this.elapsed += delta;
    if (
      this.task === 'recall' &&
      !this.feedback &&
      !this.usedHelp &&
      this.elapsed >= 8000
    ) {
      this.hints = this.usedHelp = true;
      this.note = 'Take your time. The marked keys can help.';
    }
    if (this.elapsed >= this.budget && !this.extended) {
      // Finish a near-complete phrase or a running timed answer before moving on.
      const playing =
        this.stage === 3
          ? this.cursor > 0
          : (this.hand.cursor > 0 && !this.feedback) ||
            (this.review && runner.state === 'waiting' && session.pulse);
      if (!playing || this.elapsed > this.budget + 8000) {
        this.next(false);
        return;
      }
    }
    if (this.question) return;
    if (this.review && !this.feedback && runner.state === 'answered' && runner.last) {
      const grade = runner.last.result;
      const attempted = grade.perEvent.some((e) => e.onsetTs !== null);
      const view = templateForItem(this.review).view(this.review.params);
      if (attempted) this.reviewMisses = grade.correct ? 0 : this.reviewMisses + 1;
      this.note = !attempted
        ? 'Let’s try something quieter.'
        : grade.correct
          ? 'You found it.'
          : grade.perEvent[0]?.status === 'wrong-inversion'
            ? 'Right notes. Put ' + view.answer.split(' ')[0] + ' on the bottom.'
            : 'Try ' + view.answer + ' next time.';
      this.feedbackUntil = now + (grade.correct ? 850 : 2500);
      if (!attempted) this.reviewMisses = 2;
    }
    if (this.feedback && now >= this.feedbackUntil) this.again();
    if (this.stage === 3) this.followBeat();
  }

  next(manual = true) {
    if (this.done || this.paused) return;
    if (this.inLesson) {
      this.leaveLesson(this.clock);
      return;
    }
    this.saveVariation();
    this.stopSound();
    if (this.stage === 1 && (this.work.lesson || this.work.tune) && !this.lessonDone) {
      this.inLesson = true;
      if (!this.preview) practice.saveDaily(this.details());
      this.review = null;
      this.elapsed = 0;
      this.lastAction = this.clock;
      this.feedbackUntil = this.demoUntil = 0;
      return;
    }
    this.pendingReview = this.pendingHear = false;
    this.question = false;
    this.creative = false;
    this.notation = false;
    this.stage++;
    if (!this.done && !this.preview) practice.saveDaily(this.details());
    this.elapsed = 0;
    this.extended = false;
    if (manual) this.lastAction = this.clock;
    this.loops = this.clean = 0;
    this.hints = true;
    this.review = null;
    this.task = 'original';
    this.note = '';
    this.demoUntil = this.feedbackUntil = 0;
    if (this.done) {
      this.close();
      return;
    }
    if (this.stage === 1) {
      this.ask();
      return;
    }
    this.setPhrase(this.piece.cues);
    if (this.stage === 2 && this.etude && this.coach?.etude?.independent)
      this.hints = false;
    if (this.coach && this.stage === 4 && this.first?.corrections === 0 && !this.gentle)
      this.hints = false;
    if (this.stage === 3) {
      this.playAlong();
      return;
    }
    if (this.coach && this.stage === 2) {
      this.notation = this.work.applied
        ? this.work.applied.tracks.at(-1) === 'reading'
        : !!this.work.outcome && this.work.lesson?.track === 'reading';
      // Wait for the lesson component to release its audio before playback.
      this.pendingHear = true;
    } else if (this.focus === 'ear' || this.focus === 'rhythm') this.hear();
  }

  private setPhrase(cues: Cue[], task: Task = 'original') {
    this.cues = cues;
    this.task = task;
    this.hand = new Rehearsal();
    this.note = '';
    this.missRun = this.prevMistakes = 0;
    this.feedbackUntil = 0;
  }

  private ask(repeat?: DrillItem) {
    this.feedbackUntil = 0;
    this.note = '';
    this.hand = new Rehearsal();
    // Two misses earn a short, familiar phrase before the next scheduled item.
    const reset = this.reviewMisses >= 2;
    if (reset) {
      this.reviewMisses = 0;
      if (!this.preview) practice.stopReview();
    }
    const graded = !this.etude || this.coach?.etude?.drill;
    this.review = this.preview || reset || !graded ? null : practice.dailyReview(repeat);
    this.reviewing = !!this.review;
    if (this.review) return;
    this.hints = reset || this.gentle || this.echoIndex === 0;
    if (this.etude) {
      const lower = this.echoIndex++ % 2 === 1;
      const cues = this.etude.cues;
      const group = reset ? cues.slice(0, 2) : lower ? cues.slice(-4) : cues.slice(0, 4);
      this.setPhrase(
        melody(group.map((c) => (lower ? Math.min(...c.keys) : Math.max(...c.keys)))),
        reset ? 'rest' : 'echo'
      );
      this.hear();
      return;
    }
    const size = this.gentle ? 2 : echoes.length;
    this.setPhrase(
      melody(echoes[reset ? 0 : this.echoIndex++ % size]!),
      reset ? 'rest' : 'echo'
    );
    this.hear();
  }

  skipReview() {
    if (this.stage !== 1 || this.paused) return;
    this.stopSound();
    this.lastAction = this.clock;
    this.ask();
  }
  hear() {
    if (this.review || this.stage === 3 || this.done || this.feedback || this.paused)
      return;
    if (this.task === 'recall') this.usedHelp = true;
    const example = this.task === 'recall' ? this.recall?.example : undefined;
    const together = this.question && this.focus === 'rhythm' && !this.etude;
    const notes = example ?? demonstration(this.cues, this.bpm);
    if (together) notes.push(...accompaniment(this.cues, this.bpm, 1));
    const playback = session.playClip(notes);
    if (this.stage === 2 && playback) this.work.listened = true;
    this.demoUntil = playback?.endsAtMs ?? 0;
    this.lastAction = this.clock;
  }

  private playAlong() {
    const playback = session.playClip(
      accompaniment(this.cues, this.bpm, this.beatsPerCue),
      {
        bpm: this.bpm,
        beats: this.cues.length * this.beatsPerCue,
        countIn: this.meter,
        ...(this.meter === 3 ? { meter: 3 } : {}),
      }
    );

    if (this.muted) session.setClipMuted(true);
    this.startAt = playback?.startsAtMs ?? this.clock;
    this.lastBeat = -1;
    this.creative = false;
    this.rounds = 0;
    this.barMatches = 0;
    this.missedBeat = false;
    this.hit = false;
    this.hand = new Rehearsal();
  }
  slowDown() {
    if (this.stage !== 3 || this.paused || this.bpm <= 42) return;
    this.saveVariation();
    this.bpm = Math.max(42, this.bpm - 8);
    this.hints = true;
    this.lastAction = this.clock;
    this.playAlong();
  }
  toggleBacking() {
    this.lastAction = this.clock;
    this.muted = !this.muted;
    session.setClipMuted(this.muted);
  }
  private saveVariation() {
    if (!this.creative) return;
    this.creative = false;
    const take = this.sketch.take();
    if (!take.notes.length) return;
    const duration = (this.cues.length * this.beatsPerCue * 60) / this.bpm;
    const offset = (this.sketchStart - this.startAt) / 1000 - this.rounds * duration;
    const notes = take.notes
      .map((n) => ({ ...n, at: Math.max(0, n.at + offset) }))
      .filter((n) => n.at < duration);
    if (!notes.length) return;
    this.work.variation = { ...take, notes };
    this.phrases++;
    if (!this.preview) practice.saveDaily(this.details());
  }

  private followBeat() {
    if (this.musicBeat < 0) return;
    const beat = Math.floor(this.musicBeat / this.beatsPerCue);
    if (beat === this.lastBeat) return;
    const round = Math.floor(beat / this.cues.length);
    if (round > this.rounds) {
      this.saveVariation();
      const whole = this.barMatches === this.cues.length && !this.missedBeat;
      if (whole) this.phrases++;
      this.hints = !whole;
      this.rounds = round;
      this.creative = !!this.coach && (this.etude ? whole : this.rounds % 2 === 1);
      if (this.creative) {
        this.sketch = new Rehearsal();
        this.sketchStart = 0;
      }
      this.barMatches = 0;
      this.missedBeat = false;
    }
    this.lastBeat = beat;
    this.hit = false;
    const held = this.hand.held;
    this.hand = new Rehearsal();
    this.hand.held = held;
  }

  key(input: KeyInput) {
    if (this.paused || this.done || this.disposed || this.inLesson || this.question)
      return;
    if (input.down) this.lastAction = this.clock;
    if (this.review || this.countIn) return;
    if (this.hearing) {
      if (!input.down) this.hand.release(input.pitch, input.ts);
      return;
    }
    if (this.feedback) {
      if (!input.down) this.hand.release(input.pitch, input.ts);
      return;
    }
    if (this.stage === 3) {
      this.followBeat();
      if (this.creative) {
        if (!this.sketchStart && input.down) this.sketchStart = input.ts;
        if (!input.down) this.hand.release(input.pitch, input.ts);
        this.sketch.record(input, false);
        return;
      }
      if (this.etude && input.down && !this.target.keys.includes(input.pitch))
        this.missedBeat = true;
      if (this.hit) {
        if (!input.down) this.hand.release(input.pitch, input.ts);
        else this.hand.held.add(input.pitch);
        return;
      }
    }
    const target = this.target;
    const matched = this.hand.play(input, target, this.preview, this.hints);
    if (!matched) {
      if (this.stage !== 3 && this.hand.corrections > this.prevMistakes) {
        this.hints = true;
        this.prevMistakes = this.hand.corrections;
        this.missRun++;
        if (this.task === 'recall') {
          this.usedHelp = true;
          if (this.prevMistakes >= 3) {
            this.finishRecall(false);
            return;
          }
        }
        if (this.stage === 2 && this.task !== 'rest') {
          if (this.task === 'pair' && this.missRun >= 2) {
            this.clean = 0;
            this.setPhrase(this.resetKeys, 'rest');
            return;
          }
          if (this.missRun >= 3) {
            this.simplify();
            return;
          }
        }
        this.note =
          this.prevMistakes > 1
            ? 'Take it one key at a time. Try ' + names(target) + '.'
            : 'Look for ' + names(target) + ' on the marked keys.';
      }
      return;
    }
    this.missRun = 0;
    if (this.preview && target.keys.length > 1) session.play(target.keys, 0.55);
    this.note = '';
    if (this.stage === 3) {
      this.hit = true;
      this.barMatches++;
      return;
    }
    if (this.hand.cursor !== this.cues.length) return;
    this.phrases++;
    if (this.task === 'recall') {
      this.finishRecall(true);
      return;
    }
    this.loops++;
    const take = this.hand.take();
    if (
      this.etude &&
      ((this.stage === 2 && this.task === 'original' && !this.first) || this.stage === 4)
    )
      this.trouble = take.corrections ? this.hand.lastMiss : undefined;
    if (this.stage === 2 && this.task === 'original' && !this.first) this.first = take;
    if (this.stage === 2 && this.notation && this.task === 'original')
      this.work.read = true;
    if (this.stage === 4) this.latest = take;
    if (
      !this.preview &&
      (this.phrases === 1 || this.first === take || this.latest === take)
    )
      practice.saveDaily(this.details());
    const clean = !take.corrections;
    this.clean = clean ? this.clean + 1 : 0;
    this.feedbackUntil = this.clock + 1150;
    if (this.stage === 0 || this.stage === 2) {
      if (!clean) this.bpm = Math.max(this.etude ? 42 : 54, this.bpm - 6);
      else if (this.clean >= 2 && !this.gentle && (!this.etude || !take.assisted))
        this.bpm = Math.min(
          this.coach?.etude ? this.coach.etude.pace + 6 : 88,
          this.bpm + 3
        );
    }
    this.note =
      this.stage === 4 && this.first
        ? 'Latest take ready.'
        : this.first === take
          ? 'First take ready for comparison.'
          : this.clean === 2 && this.hints && this.stage === 2
            ? 'Try it without the lights.'
            : clean
              ? 'That’s the whole phrase.'
              : 'You found your way through.';
  }

  private simplify() {
    const start = Math.max(0, this.hand.lastMiss - 1);
    this.clean = 0;
    this.hints = true;
    this.bpm = Math.max(this.etude ? 42 : 54, this.bpm - 6);
    this.setPhrase(this.cues.slice(start, start + 2), 'pair');
    this.hear();
  }

  private again() {
    if (this.task === 'recall') {
      this.hints = true;
      this.setPhrase(this.recalled?.outcome === 'retry' ? this.resetKeys : this.warmup);
      return;
    }
    if (this.stage === 1) {
      this.ask();
      return;
    }
    this.hints =
      this.stage === 4 && this.coach && !this.gentle
        ? this.hand.corrections > 0
        : this.clean < 2;
    if (this.stage === 2 && this.task === 'original') {
      if (
        this.coach &&
        !this.asked &&
        this.hand.corrections < 2 &&
        this.budget - this.elapsed > 8000
      ) {
        this.asked = this.question = true;
        this.feedbackUntil = 0;
        this.note = '';
        this.setPhrase(this.piece.cues);
        this.hear();
        return;
      }
      if (this.hand.corrections >= 2) {
        this.simplify();
        return;
      }
      if (this.clean >= 3 && !this.gentle && this.loops % 2 === 1) {
        this.hints = true;
        const stretch = this.etude
          ? studies.get(this.etude.other)!.cues.slice(0, this.etude.cues.length)
          : (this.alternate ? music : variations)[this.focus].cues;
        this.setPhrase(stretch, 'stretch');
        if (this.focus === 'ear') this.hear();
        return;
      }
    }
    if (this.stage === 0) {
      const reverse = !this.gentle && this.loops % 4 >= 2;
      if (this.loops % 2 === 0) this.hints = true;
      this.setPhrase(
        this.etude
          ? reverse
            ? this.etude.cues.slice(-4)
            : this.warmup
          : reverse
            ? melody([64, 62, 60, 64])
            : warm.cues
      );
      return;
    }
    this.setPhrase(this.piece.cues);
    if (this.focus === 'ear') this.hear();
  }

  toggleHints() {
    this.hints = !this.hints;
    if (this.task === 'recall' && this.hints) this.usedHelp = true;
    if (!this.hints && !this.feedback) this.note = '';
    this.lastAction = this.clock;
  }
  toggleExtra() {
    this.extended = !this.extended;
    this.lastAction = this.clock;
  }
  private stopSound() {
    if (this.reviewing && !this.preview) practice.stopReview();
    this.reviewing = false;

    session.stopClip();
    session.stopPreview();
  }
  pause() {
    if (this.paused || this.done) return;
    this.beforePause = this.review && runner.state !== 'answered' ? this.review : null;
    this.paused = true;
    this.stopSound();
    session.panic();
  }
  resume(now: number) {
    if (!this.paused || this.done) return;
    this.paused = false;
    this.clock = this.lastAction = now;
    this.feedbackUntil = this.demoUntil = 0;
    if (this.inLesson) return;
    if (this.question) {
      this.hear();
      return;
    }
    if (this.task === 'recall' && this.recalled) this.again();
    else if (this.stage === 1) this.ask(this.beforePause ?? undefined);
    else if (this.stage === 3) this.playAlong();
    else {
      this.setPhrase(this.cues, this.task);
      if (this.focus === 'ear' && this.stage > 0) this.hear();
    }
  }
  finish() {
    if (this.done) return;
    this.after = 0;
    this.saveVariation();
    this.stage = 5;
    this.paused = false;
    this.close();
  }
  close() {
    if (this.disposed) return;
    this.disposed = true;
    this.stopSound();
    if (!this.preview) practice.end('ended', this.details());
  }

  private bookmark(): Bookmark | undefined {
    if (this.done || this.preview) return;
    // An interrupted opening with recorded work can continue at review.
    // A completed course turn goes straight to the following phrase.
    const step = this.inLesson
      ? this.work.outcome || this.work.applied || this.work.rehearsal
        ? 2
        : 'lesson'
      : (Math.max(1, this.stage) as Step);
    // Plan selection is adaptive. Keep the original lesson and timing if
    // a saved warm-up has since changed the coach’s recommendation.
    const plan = this.coach;
    return {
      step,
      lesson: plan && {
        etude: plan.etude,
        pick: plan.pick,
        tune: plan.tune,
        rehearsal: plan.rehearsal,
        place: plan.place,
        adaptation: plan.adaptation,
        gentle: plan.gentle,
      },
      minutes: this.minutes,
      total: this.minutes + this.after,
      focus: this.focus,
      alternate: this.alternate,
    };
  }
  private details(): NonNullable<SessionRow['daily']> {
    const performance =
      this.first || this.latest
        ? {
            etude: this.etude?.id,
            trouble: this.trouble,
            skill: this.focus,
            alternate: this.alternate,
            first: this.first,
            latest: this.latest,
          }
        : undefined;
    return {
      bookmark: this.bookmark(),
      coach: this.coach ? { ...this.work } : undefined,
      focus: skills[this.focus],
      phrases: this.phrases,
      nextVariation: performance ? this.nextVariation : undefined,
      activeMs: this.activeMs,
      takeaway: this.summary,
      next: this.nextTip,
      performance,
      recall: this.recalled,
      mastery: this.mastery,
    };
  }
}

export function names(cue: Cue) {
  return cue.keys.map((n) => noteNameOf(n)).join(' · ');
}
