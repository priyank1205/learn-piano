import { diagnosisHistory, diagnosisPlan, issues } from './diagnosis.ts';
import { decisions, stageHistory, stagePlan } from './stage.ts';
import { notesClosed, progress, selfLed, type Project } from './plan.ts';

export type Observation = {
  ts: number;
  title: string;
  detail: string;
  note?: string;
  cue?: string;
};

export function observations(p: Project): Observation[] {
  const log: Observation[] = [
    {
      ts: p.started,
      title: 'Unfamiliar score',
      detail: p.solo ? 'Score only' : 'With guidance',
    },
  ];
  const reading = p.reading;
  if (reading) {
    log.push({
      ts: reading.ts,
      title: 'My reading',
      detail: reading.intent,
      note: reading.method,
      cue: reading.sections.map((x) => x.name + ' · ' + x.cue).join(' / '),
    });
    for (const r of p.trials)
      log.push({
        ts: r.ts,
        title: reading.sections[r.index]!.name,
        detail: r.status === 'ready' ? 'Started and joined unaided' : 'Another pass',
        cue: r.note || undefined,
      });
  }
  if (p.first)
    log.push({
      ts: p.first.ts,
      title: 'First complete run',
      detail: p.first.minutes + ' min · Self-report',
      note: p.first.note,
    });
  for (const cycle of p.repairs) {
    log.push(...diagnosisHistory(cycle.entries));
    if (cycle.recall)
      log.push({
        ts: cycle.recall.ts,
        title: 'Cold start',
        detail: 'Before looking back',
        note: cycle.recall.heard,
      });
    if (cycle.check)
      log.push({
        ts: cycle.check.compared,
        title: 'Delayed check',
        detail: {
          held: 'Entry and repair held unaided',
          lost: 'A spot slipped',
          help: 'Used a prompt',
        }[cycle.check.result],
      });
  }
  log.push(...stageHistory(p.stage));
  if (p.close)
    log.push({
      ts: p.close.ts,
      title: 'Next time',
      detail: selfLed(p) ? 'Self-directed · Self-report' : 'With support',
      cue: p.close.lesson,
    });
  return log;
}

// Show patterns in the player's own observations, without inferring a cause
// from the number of repetitions or turning journal entries into grades.
export function patterns(history: Project[]) {
  return Object.entries(issues)
    .flatMap(([key, label]) => {
      const work = history.filter((p) =>
        p.repairs.some((r) =>
          r.entries.some((e) => e.type === 'locate' && e.issue === key)
        )
      );
      const wins = work
        .flatMap((p) =>
          p.repairs.flatMap((r) => {
            if (
              r.check?.result !== 'held' ||
              !r.entries.some((e) => e.type === 'locate' && e.issue === key)
            )
              return [];
            const change = r.entries.findLast((e) => e.type === 'repair');
            return change
              ? [{ title: p.source.title, change: change.change, ts: r.check.ts }]
              : [];
          })
        )
        .sort((a, b) => b.ts - a.ts);
      return work.length ? [{ label, count: work.length, last: wins[0] }] : [];
    })
    .sort((a, b) => b.count - a.count);
}

// Keep the pianist’s current choices together, ahead of the full dated record.
function atThePiano(p: Project) {
  const concert = stagePlan(p.stage, p.source.title, p.updated);
  const { programme, anchors, last } = concert;
  const lines: string[] = [];
  if (programme) {
    lines.push(
      [concert.date, programme.room, programme.minutes + ' min']
        .filter(Boolean)
        .join(' · '),
      ...programme.order.map((work, i) => i + 1 + '. ' + work)
    );
    if (anchors)
      lines.push(
        'Sound · ' + anchors.intention,
        'Start · ' + anchors.entry,
        'Rejoin · ' + anchors.rejoin
      );
    if (last?.type === 'repair') lines.push('Adjustment · ' + last.note);
    if (last?.type === 'decision') lines.push(decisions[last.choice] + ' · ' + last.why);
  } else if (p.reading) {
    const { sections, next } = progress(p);
    lines.push(p.reading.intent, p.reading.method);
    if (next)
      lines.push('Next · ' + next.name + (next.last?.note ? ' · ' + next.last.note : ''));
    for (const part of sections) lines.push(part.name + ' · ' + part.cue);
    const cycle = p.repairs.at(-1);
    if (cycle) {
      const { focus, prediction, repair, step } = diagnosisPlan(cycle.entries);
      if (focus) lines.push(focus.spot + ' · ' + focus.symptom);
      if (prediction && step === 'observe')
        lines.push('Test · ' + prediction.experiment, 'Expect · ' + prediction.expected);
      if (repair && step === 'rejoin')
        lines.push('Change · ' + repair.change, 'Listen for · ' + repair.criterion);
    }
  }
  if (p.close) lines.push('Next piece · ' + p.close.lesson);
  if (!lines.length) return '';
  if (!p.close) lines.push('', 'What I heard', '', '', 'What I’ll change', '', '');
  return ['At the piano', ...lines].join('\n');
}

export function notebook(p: Project) {
  if (notesClosed(p)) return p.source.title + '\n\nNotes reopen after your cold start.';
  return [
    p.source.title,
    atThePiano(p),
    'Rehearsal journal · ' +
      (p.solo && !p.helped && p.close?.own !== false ? 'Score only' : 'With support'),
    ...observations(p).map((r) =>
      [new Date(r.ts).toLocaleDateString() + ' · ' + r.title, r.detail, r.note, r.cue]
        .filter(Boolean)
        .join('\n')
    ),
  ]
    .filter(Boolean)
    .join('\n\n');
}
