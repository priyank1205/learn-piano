import type { SavedPiece } from '../store/types.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { studyKey, studyUrl, syllabus } from '../curriculum/syllabus.ts';
import { stagePieceUrl } from '../curriculum/stagePiece.ts';
import { tuneById, tuneUrl } from '../book/tunes.ts';
import { stepNames } from '../lesson/progress.ts';
import { taughtPiece, pieceUrl } from '../lesson/pieces/index.ts';
import { workFor } from '../diploma/course.ts';
import { paperNames } from '../exam/plan.ts';
import { lessonUrl } from '../mastery/skills.ts';
import { marksText, passes } from '../mastery/proof.ts';
import { levels } from '../reading/levels.ts';
import { lessons } from '../ear/lessons.ts';
import { byId as movement } from '../technique/course.ts';
import { independent, topics, type Check } from '../theory/course.ts';
import { byId as improvisation } from '../improv/lessons.ts';
import type { Take } from '../improv/path.ts';
import { byId as sound } from '../musicality/course.ts';
import { versionId, type Version } from '../musicality/plan.ts';
import { isSong, piece } from '../song/catalog.ts';
import { selectionName } from '../portfolio/model.ts';
import type { Performance } from '../portfolio/capture.ts';
import { trainingUrl, type RehearsalLog } from '../performance/plan.ts';
import { areas, bar, parts, pct, source, type Item } from './model.ts';

const path = new Map(
  syllabus.flatMap((stage, n) =>
    stage.lessons.flatMap((l) =>
      l.studies.map(
        (s, i) =>
          [
            studyKey(l, i),
            {
              title: s.title,
              lesson: l.title,
              href: studyUrl(l, i),
              stage: n + 1,
              cue: l.cue,
            },
          ] as const
      )
    )
  )
);
const stage = (id: string) => {
  const n = syllabus.findIndex((s) => s.id === id);
  return n < 0 ? 'Stage check' : 'Stage ' + (n + 1);
};
export function titleOf(id: string) {
  return isSong(id) ? piece(id).title : id;
}
export function theoryItem(c: Check): Item {
  return {
    ts: c.ts,
    area: 'theory',
    title: topics.find((t) => t.id === c.id)?.title ?? 'Theory exercise',
    detail: parts(
      source(c.source),
      c.helped
        ? 'With hints'
        : independent(c)
          ? 'Solved independently'
          : 'Tried with corrections'
    ),
    href: lessonUrl('theory', c.id),
    key: 'theory/' + c.id,
    check: independent(c) ? 'pass' : c.helped ? undefined : 'retry',
    cue: !independent(c) ? 'Predict the answer before using a hint.' : undefined,
  };
}
export function improvItem(t: Take, kept: ReadonlySet<number>): Item {
  const l = improvisation(t.setup.id);
  return {
    ts: t.ts,
    area: 'improv',
    title: l?.title ?? 'Free jam',
    detail: parts(
      source(t.source),
      t.setup.key,
      t.setup.bars + ' bars',
      t.setup.tempo + ' bpm',
      t.setup.lights ? 'With lights' : 'Without lights',
      kept.has(t.ts) && 'Kept'
    ),
    href: lessonUrl('improv', t.setup.id),
    recording: l && t.notes.length ? 'improv-' + t.ts : undefined,
  };
}
export function musicalityItem(v: Version): Item {
  const l = sound(v.id);
  return {
    ts: v.ts,
    area: 'musicality',
    title: l?.title ?? 'Listening study',
    detail: parts(
      source(v.source),
      l?.skill,
      v.help ? 'With support' : v.heard ? 'Heard the difference' : 'Listen again'
    ),
    recording: l && v.take.notes.length ? versionId(v) : undefined,
    href: lessonUrl('musicality', v.id),
  };
}
export function performanceItem(p: Performance): Item {
  return {
    ts: p.ts,
    area: 'performance',
    also: ['songs'],
    title: titleOf(p.selection.song),
    detail: parts(
      source(p.source),
      p.recital ? 'Recital' : 'Recording',
      selectionName(p.selection),
      p.timed && p.bpm + ' bpm'
    ),
    recording: p.take.notes.length ? p.id : undefined,
    href: trainingUrl(p.selection),
  };
}
export function rehearsalItem(p: RehearsalLog, ts: number): Item {
  return {
    ts,
    area: 'performance',
    also: ['songs'],
    title: titleOf(p.selection.song),
    detail: parts(
      { memory: 'From memory', repair: 'Repair', recover: 'Recovery' }[p.kind],
      bar(p.bar),
      p.assisted ? 'With help' : p.clean ? 'Clean run' : 'Try again'
    ),
    href: trainingUrl(p.selection, p.kind),
  };
}

const measure = (n: number, pulse?: number) =>
  parts(pct(n) + ' notes', pulse !== undefined && pct(pulse) + ' on time');
const group = (from: number, to: number) =>
  from === to ? 'Bar ' + from : 'Bars ' + from + '–' + to;
export function studyItem(
  a: StudyAttempt,
  saved: ReadonlyMap<string, SavedPiece>,
  kept: ReadonlySet<number>
): Item {
  const {
    ts,
    reading,
    ear,
    technique,
    tune,
    stagePiece,
    piece: p,
    exam,
    proof,
    repair,
  } = a;
  if (a.theory) return theoryItem(a.theory);
  if (a.improv) return improvItem(a.improv, kept);
  if (a.musicality) return musicalityItem(a.musicality);
  if (a.performance) return performanceItem(a.performance);
  if (a.rehearsal) return rehearsalItem(a.rehearsal, ts);
  const check =
    a.mode === 'guided' || a.preparation || a.result === 'practice'
      ? undefined
      : a.result;
  const base = {
    ts,
    check,
    key: a.key,
    cue:
      check === 'retry' && a.trouble !== undefined
        ? 'Start with change ' + (a.trouble + 1) + '.'
        : undefined,
  };
  const mode = parts(
    { guided: 'Guided', independent: 'Independent', timed: 'With the beat' }[a.mode],
    a.bpm !== undefined && a.mode === 'timed' && a.bpm + ' bpm'
  );
  if (proof) {
    const { course, phase, stage: id } = proof.page;
    return {
      ts,
      area: course,
      also: ['assessments'],
      title: proof.title,
      key: ['proof', course, id, phase].join('/'),
      check: check === 'pass' && passes(proof) ? 'pass' : 'retry',
      detail: parts(
        stage(id),
        phase === 'retain' ? 'Recall' : 'Unfamiliar music',
        marksText(proof),
        proof.witness
      ),
      cue: proof.cue,
      note: proof.note,
      take: proof.take,
      href: '#/roadmap?skill=' + course + '&stage=' + id,
    };
  }
  if (exam || repair) {
    const { paper, stage: id } = (exam ?? repair)!;
    return {
      ts,
      area: 'assessments',
      also: paper === 'piece' ? ['songs'] : [paper],
      title: stage(id) + ' · ' + paperNames[paper],
      key: 'exam/' + id + '/' + paper,
      check: exam ? check : undefined,
      detail: exam
        ? parts(exam.title, measure(exam.accuracy, exam.pulse))
        : repair &&
          parts(
            { guide: 'Guided repair', join: 'Rejoined phrase', return: 'Later check' }[
              repair.phase
            ],
            repair.clean ? 'Clean' : 'Practising'
          ),
      take: exam?.take,
      cue: exam?.cue ?? repair?.cue,
      href: '#/exam?stage=' + id,
    };
  }
  if (reading || ear) {
    const area = reading ? 'reading' : 'ear';
    const d = (reading ?? ear)!;
    const l = (reading ? levels : lessons).find((l) => l.id === d.id);
    return {
      ...base,
      area,
      key: area + '/' + d.id,
      title: l?.title ?? areas[area],
      detail: parts(mode, measure(d.accuracy, reading?.pulse ?? ear?.timing), bar(d.bar)),
      cue: check === 'retry' ? l?.tip : undefined,
      href: lessonUrl(area, d.id),
    };
  }
  if (technique) {
    const l = movement(technique.lesson);
    return {
      ...base,
      area: 'technique',
      key: technique.endurance ? undefined : 'technique/' + technique.lesson,
      check: technique.endurance ? undefined : check,
      title: l?.title ?? 'Technique exercise',
      detail: parts(
        technique.endurance && 'Endurance',
        mode,
        technique.ease === 'stop'
          ? 'Stopped to rest'
          : technique.ease === 'tense'
            ? 'Felt tension'
            : 'Comfortable'
      ),
      note: technique.message,
      recording: l && technique.take.notes.length ? 'tech-' + ts : undefined,
      href: lessonUrl('technique', technique.lesson),
    };
  }
  if (stagePiece) {
    const x = stagePiece;
    return {
      ...base,
      check: x.kind === 'check' ? check : undefined,
      area: 'songs',
      title: titleOf(x.id),
      detail: parts(
        'Stage piece',
        group(x.from, x.to),
        stepNames[x.part],
        mode,
        measure(x.accuracy, x.pulse)
      ),
      cue:
        check === 'retry' && x.bar !== undefined
          ? 'Revisit bar ' + x.bar + '.'
          : undefined,
      href: stagePieceUrl(x.id),
    };
  }
  if (p || tune) {
    const t = tune && tuneById(tune.id);
    const own = p && saved.get(p.id);
    const lesson = p && (p.diploma ? workFor(p.id) : (own?.lesson ?? taughtPiece(p.id)));
    const section =
      p &&
      (p.section === 'whole'
        ? 'Whole piece'
        : (lesson?.sections.find((s) => s.id === p.section)?.title ?? p.section));
    const x = (p ?? tune)!;
    const key = JSON.stringify([
      p ? 'piece' : 'tune',
      x.id,
      !!p?.diploma,
      p?.compact ?? true,
      p?.section,
      p?.step,
      p?.drill,
      tune?.part,
      x.bar,
    ]);
    return {
      ...base,
      key,
      check: x.bar === undefined ? check : undefined,
      area: p?.diploma ? 'diploma' : 'songs',
      also: p?.diploma ? ['songs'] : undefined,
      title: own?.title ?? t?.title ?? titleOf(x.id),
      detail: parts(
        section,
        stepNames[p?.step ?? tune!.part],
        bar(x.bar),
        mode,
        measure(x.accuracy, x.pulse)
      ),
      measure:
        a.mode === 'timed' && a.bpm && x.bar === undefined
          ? { id: key + '/' + a.bpm, bpm: a.bpm, accuracy: x.accuracy }
          : undefined,
      href:
        p && lesson ? pieceUrl(p.id, p.section, p.diploma) : t ? tuneUrl(t) : undefined,
    };
  }
  const s = path.get(a.key);
  const part =
    a.preparation === 'first'
      ? 'First move'
      : a.preparation === 'repair'
        ? 'Tricky spot'
        : a.preparation
          ? 'Joined group'
          : mode;
  return {
    ...base,
    area: 'path',
    title: s?.title ?? a.key,
    detail: parts(
      s && 'Stage ' + s.stage,
      s?.lesson,
      part,
      a.group &&
        'Changes ' +
          (a.group.from + 1) +
          (a.group.size > 1 ? '–' + (a.group.from + a.group.size) : '')
    ),
    cue: base.cue ?? (check === 'retry' ? s?.cue : undefined),
    href: s?.href ?? '#/path',
  };
}
