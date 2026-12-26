import type { Settings } from '../store/types.ts';
import { isSong } from '../song/catalog.ts';
import { rangeUrl, aspects, aspectName } from '../keyboard/range.ts';
import { isCourse } from '../song/course/plan.ts';
import { isOwn } from '../lesson/plan.ts';
import { barUrl, sequence } from '../song/skills/progress.ts';
import { playable, checkUrl, outcomeName } from '../teaching/returns.ts';
import { movementUrl, movements } from '../technique/movement.ts';
import { byId } from '../musicality/course.ts';
import { lessonUrl } from '../mastery/skills.ts';
import { artUrl, artistry } from '../musicality/artistry.ts';
import { results, programmeUrl } from '../expression/plan.ts';
import { studies, link } from '../expression/course.ts';
import { recitalTitle, recital } from '../diploma/plan.ts';
import { workFor, studioUrl } from '../diploma/course.ts';
import { findWork, workUrl } from '../recital/programmes.ts';
import { outcomes as liveOutcomes, projectUrl, rooms } from '../live/path.ts';
import { course, lessonUrl as ensembleUrl, stageUrl } from '../ensemble/course.ts';
import { settings, outcomes, advice } from '../ensemble/plan.ts';
import { studies as advanced, url } from '../musicianship/course.ts';
import { keys, together } from '../musicianship/music.ts';
import { applicationHistory } from '../musicianship/applications.ts';
import { briefs } from '../musicianship/briefs.ts';
import { briefUrl, material, versionUrl } from '../musicianship/professional.ts';
import { projectUrl as project } from '../musicianship/plan.ts';
import { attempts } from '../artistry/plan.ts';
import {
  projects as independentProjects,
  journalUrl,
  notesClosed,
} from '../independence/plan.ts';
import { observations as rehearsalNotes } from '../independence/notebook.ts';
import { targets, flowText, recallText } from '../validation/plan.ts';
import { parts, bar, source, pct, portfolio, type Item, type Area } from './model.ts';
import {
  titleOf,
  theoryItem,
  improvItem,
  musicalityItem,
  performanceItem,
} from './studies.ts';

// These observations live outside session rows. Keep them visible without
// turning a listener's note, a reflection or a sketch into a timed session.
export function observations(
  s: Settings,
  kept: ReadonlySet<number>,
  recordings: ReadonlyMap<string, Item>
) {
  const out: Item[] = [];
  const add = (i: Item) => out.push(i);
  const first = s.firstSession?.profile;
  if (first?.measuredAt && !first.preview && !first.novice)
    add({
      ts: first.measuredAt,
      area: 'assessments',
      title: 'Starting assessment',
      detail: 'Musical fingerprint',
      href: '#/fingerprint',
    });
  for (const c of s.theory?.checks ?? []) add(theoryItem(c));
  for (const t of s.improv?.takes ?? []) if (t.notes.length) add(improvItem(t, kept));
  for (const v of s.musicality?.sketches ?? []) add(musicalityItem(v));
  for (const p of s.portfolio?.sketches ?? [])
    if (p.take.notes.length) add(performanceItem(p));
  const names = new Map(recordings);
  for (const i of out) if (i.recording) names.set(i.recording, i);
  for (const f of s.portfolio?.notes ?? []) {
    const t = names.get(f.entry);
    add({
      ts: f.ts,
      area: 'notes',
      also: [t?.area ?? 'performance'],
      title: t?.title ?? 'Performance feedback',
      detail: parts(
        source(f.source),
        bar(f.bar),
        f.next && (f.done ? 'Worked on' : 'Marked for practice')
      ),
      note: f.text,
      flagged: f.next && !f.done,
      href: t?.recording ? portfolio(t.recording) : '#/portfolio',
      recording: t?.recording,
    });
  }
  for (const c of s.teaching?.previous ?? [])
    add({
      ts: c.ts,
      area: 'notes',
      title: c.title,
      detail: parts(c.label, outcomeName[c.outcome]),
      href: '#/teacher',
    });
  for (const c of s.teaching?.checks ?? []) {
    add({
      ts: c.ts,
      area: 'notes',
      title: c.spot.title,
      detail: parts(c.spot.label, outcomeName[c.outcome]),
      flagged: c.due !== undefined,
      note: c.spot.observation,
      cue: c.spot.hint,
      href: playable(c, s) ? checkUrl(c) : '#/teacher',
    });
  }
  for (const c of Object.values(s.path?.reflections ?? {}))
    add({
      ts: c.ts,
      area: 'notes',
      also: ['path'],
      title: 'Path reflection',
      detail: source(c.source),
      note: c.text,
      href: '#/path',
    });
  for (const h of Object.values(s.barPractice ?? {})) {
    const current = sequence.flatMap((track) =>
      h.work[track] ? [{ track, ...h.work[track] }] : []
    );
    for (const e of [...current, ...(h.previous ?? [])]) {
      const { track } = e;
      add({
        ts: e.ts,
        area: track,
        also: ['songs'],
        title: titleOf(h.point.song),
        detail: parts(
          bar(h.point.bar),
          h.point.side === 'left' ? 'Left hand' : 'Right hand',
          e.helped ? 'With hints' : e.misses ? 'With corrections' : 'Practised'
        ),
        href: barUrl(h.point),
      });
    }
  }
  for (const m of s.technique?.movement ?? []) {
    add({
      ts: m.ts,
      area: 'technique',
      title: movements.find((x) => x.id === m.id)?.title ?? 'Movement check',
      detail: parts(
        source(m.source),
        m.before,
        m.after === 'easy'
          ? 'At ease'
          : m.after === 'stop'
            ? 'Stopped to rest'
            : 'Felt tension'
      ),
      note: m.note,
      href: movementUrl(m.id),
    });
  }
  for (const [id, r] of Object.entries(s.technique?.reflections ?? {}))
    add({
      ts: r.ts,
      area: 'notes',
      also: ['technique'],
      title: 'Technique reflection',
      detail: source(r.source),
      note: r.text,
      href: lessonUrl('technique', id),
    });
  for (const c of s.musicality?.reviews ?? [])
    add({
      ts: c.ts,
      area: 'musicality',
      also: ['notes'],
      title: byId(c.id)?.title ?? 'Piano review',
      detail: parts(
        source(c.source),
        c.clear ? 'Clear at the piano' : 'Revisit at the piano'
      ),
      note: c.text,
      href: lessonUrl('musicality', c.id) + '&piano',
    });
  for (const c of s.musicality?.artistry?.reviews ?? []) {
    const l = artistry.find((t) => t.id === c.id);
    add({
      ts: c.ts,
      area: 'artistry',
      also: ['musicality', 'notes'],
      title: l?.title ?? 'Concert artistry',
      detail: parts(source(c.source), l && titleOf(l.song), c.intention),
      note: c.note,
      href: artUrl(c.id),
    });
  }
  const expression = s.musicality?.expression;
  for (const c of expression?.reviews ?? []) {
    const l = studies.find((t) => t.id === c.id);
    add({
      ts: c.ts,
      area: 'musicality',
      also: ['notes'],
      title: l?.title ?? 'Expression',
      detail: parts(l && titleOf(l.song), source(c.source), results[c.result]),
      note: c.note,
      href: l ? link(l) : '#/musicality?expression',
    });
  }
  for (const c of expression?.performances ?? [])
    add({
      ts: c.ts,
      area: 'performance',
      also: ['musicality', 'notes'],
      title: titleOf(c.song),
      detail: parts('Expression', source(c.source), results[c.result]),
      note: c.note,
      href: programmeUrl(c.song),
    });
  for (const [id, p] of Object.entries(s.transfer?.pieces ?? {})) {
    if (!p || (!isOwn(id) && !(isSong(id) && isCourse(id)))) continue;
    for (const [n, checks] of Object.entries(p.checks))
      for (const a of aspects) {
        const c = checks[a];
        if (!c) continue;
        add({
          ts: c.ts,
          area: 'songs',
          also: ['assessments'],
          title: titleOf(id),
          detail: parts(
            '88 keys',
            bar(+n),
            aspectName[a],
            source(c.by),
            c.clear ? 'Clear' : 'Revisit'
          ),
          href: rangeUrl(id, +n),
        });
      }
  }
  for (const c of s.validation?.checks ?? []) {
    const t = targets.find((x) => x.key === c.key);
    const m = c.measured;
    add({
      ts: c.ts,
      area: 'assessments',
      title: parts('Weekly check', t && titleOf(t.work.id)),
      detail: parts(
        source(c.method),
        flowText[c.flow],
        c.recall && recallText[c.recall],
        m && pct(m.accuracy) + ' notes'
      ),
      measure:
        m && t && c.method === 'midi'
          ? {
              id: JSON.stringify([c.key, m.device, m.shift]),
              accuracy: m.accuracy,
              bpm: t.bpm,
            }
          : undefined,
      cue: m?.cue,
      note: s.validation?.feedback?.[c.id]?.next,
      take: m?.take,
      href: '#/journey?progress',
    });
  }
  for (const r of s.exam?.reviews ?? [])
    add({
      ts: r.ts,
      area: 'notes',
      also: ['assessments'],
      title: 'Teacher review',
      detail: r.by,
      note: r.strength,
      cue: r.next,
      href: '#/exam',
    });
  for (const r of s.recital?.reviews ?? []) {
    const w = findWork(r.id);
    add({
      ts: r.ts,
      area: 'performance',
      also: ['songs', 'notes'],
      title: titleOf(r.id),
      detail: parts(
        'Stage performance',
        source(r.source),
        bar(r.bar),
        r.recalled && 'From memory'
      ),
      note: r.note,
      recording: r.take,
      href: w ? workUrl(w) : '#/path',
    });
  }
  for (const r of s.diploma?.reviews ?? []) {
    const full = r.id === recital;
    add({
      ts: r.ts,
      area: 'diploma',
      also: ['performance', 'notes'],
      title: full ? recitalTitle : (workFor(r.id)?.name ?? titleOf(r.id)),
      detail: parts(
        source(r.source),
        bar(r.bar),
        r.minutes ? r.minutes + ' min reported' : undefined
      ),
      note: r.note,
      recording: r.take,
      href: full ? '#/diploma?recital' : studioUrl(r.id),
    });
  }
  for (const n of s.ensemble?.notes ?? []) {
    const l = course.find((t) => t.id === n.study);
    add({
      ts: n.ts,
      area: 'ensemble',
      title: n.work || l?.title || 'Ensemble',
      detail: parts(settings[n.mode], outcomes[n.result]),
      note: n.words,
      cue: advice(n, l),
      href: l ? ensembleUrl(l) : stageUrl(n.room),
    });
  }
  const title = (key: string) =>
    s.live?.projects?.find((p) => p.key === key)?.title ?? titleOf(key);
  for (const e of s.live?.entries ?? [])
    add({
      ts: e.ts,
      area: 'performance',
      title: title(e.key),
      detail: parts(rooms[e.step].title, liveOutcomes[e.outcome]),
      note: parts(
        e.note,
        e.response && source(e.response.source) + ' · ' + e.response.note
      ),
      recording: e.take,
      href: projectUrl(e.key),
    });
  for (const r of s.concert?.reviews ?? [])
    add({
      ts: r.ts,
      area: 'notes',
      also: ['performance'],
      title: title(r.key),
      detail: parts('Concert review', r.by, r.place),
      note: r.strength,
      cue: r.advice,
      href: '#/concert',
    });
  for (const r of s.concert?.repairs ?? [])
    add({
      ts: r.ts,
      area: 'performance',
      title: title(r.key),
      detail: 'Concert follow-up',
      note: r.note,
      href: '#/concert',
    });
  for (const r of s.concert?.readings ?? [])
    add({
      ts: r.ts,
      area: 'reading',
      also: ['performance'],
      title: r.title,
      detail: parts('Concert check', r.by, r.fresh && 'First read'),
      cue: r.cue,
      href: '#/concert',
    });
  for (const [id, history] of Object.entries(s.musicianship?.history ?? {})) {
    const l = advanced.find((t) => t.id === id);
    for (const h of history)
      add({
        ts: h.ts,
        area: 'musicianship',
        title: l?.title ?? 'Advanced study',
        detail: parts(
          keys[h.key],
          h.midi ? 'MIDI' : 'On screen',
          h.transfer && 'New key',
          h.clean ? 'Clean' : 'Practising'
        ),
        href: l ? url(l) : '#/musicianship',
      });
  }
  const pro = s.musicianship?.professional;
  for (const b of briefs) {
    for (const r of pro?.results?.[b.id] ?? []) {
      const w = pro?.versions?.[b.id]?.find((t) => t.ts === r.ts);
      const notes = w && together(material(w).writing, w.idea);
      add({
        ts: r.ts,
        area: 'musicianship',
        title: b.title,
        detail: parts(
          'Studio brief',
          keys[r.key],
          r.midi ? 'MIDI' : 'Screen included',
          r.independent ? 'Independent' : 'Practice'
        ),
        note: w?.why,
        cue: r.cue,
        href: w ? versionUrl(b, r.ts) : briefUrl(b),
        take: notes && {
          notes,
          corrections: 0,
          assisted: !r.independent,
          spanMs: 1000 * Math.max(...notes.map((n) => n.at + n.duration)),
        },
      });
    }
  }
  for (const entry of applicationHistory(s.musicianship?.applications))
    add({ ...entry, area: 'musicianship', also: ['notes'] });
  for (const [n, projects] of Object.entries(s.musicianship?.projects ?? {}))
    for (const p of projects)
      add({
        ts: p.ts,
        area: 'musicianship',
        title: p.work,
        detail: p.intention,
        note: p.heard,
        cue: p.change,
        href: project(+n),
      });
  for (const p of attempts(s.independent)) {
    if (p.map || p.a || p.studied)
      add({
        ts: p.studied ?? p.updated,
        area: 'artistry',
        title: p.source.title,
        detail: parts('Independent study', p.map?.spot),
        note: p.map?.intent,
        cue: p.choice?.why,
        href: '#/artistry',
      });
    for (const r of p.returns ?? [])
      add({
        ts: r.ts,
        area: 'artistry',
        title: p.source.title,
        detail: 'Return from memory',
        note: parts(r.recall, r.listener),
        cue: r.change,
        href: '#/artistry',
      });
  }
  for (const p of independentProjects(s.independence)) {
    const hidden = notesClosed(p);
    for (const r of rehearsalNotes(p))
      add({
        ts: r.ts,
        area: 'artistry',
        also: ['performance'],
        title: p.source.title,
        detail: hidden
          ? 'Concert-level independence · Notes reopen after your cold start'
          : parts('Concert-level independence', r.title, r.detail),
        note: hidden ? undefined : r.note,
        cue: hidden ? undefined : r.cue,
        href: journalUrl(p.started),
      });
  }
  const coachAreas: Record<
    NonNullable<NonNullable<Settings['coach']>['history']>[number]['area'],
    Area
  > = {
    stage: 'path',
    range: 'songs',
    expression: 'musicality',
    coaching: 'notes',
    teacher: 'notes',
    recital: 'performance',
    live: 'performance',
    concert: 'performance',
    validation: 'assessments',
    ensemble: 'ensemble',
    musicianship: 'musicianship',
    diploma: 'diploma',
    artistry: 'artistry',
    independence: 'artistry',
  };
  for (const r of [...(s.coach?.history ?? []), ...(s.coach?.earlier ?? [])])
    add({
      ts: r.ts,
      area: 'daily',
      also: [coachAreas[r.area]],
      title: r.title,
      detail: parts(
        'Coach reflection',
        r.outcome === 'steady' ? 'Felt steady' : 'Worth another look'
      ),
      href: '#/daily',
    });
  return out;
}
