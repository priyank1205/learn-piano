import { plan as artistryPlan } from '../artistry/plan.ts';
import { plan as independencePlan, phases } from '../independence/plan.ts';
import { plan as musicianshipPlan } from '../musicianship/plan.ts';
import { professionalPlan, professionalUrl } from '../musicianship/professional.ts';
import { readiness } from '../concert/plan.ts';
import { barUrl, lessonUrl, studioUrl } from '../diploma/course.ts';
import { diplomaPlan, programme, recitalTitle } from '../diploma/plan.ts';
import { rooms as roles, stageUrl } from '../ensemble/course.ts';
import { advice, journey } from '../ensemble/plan.ts';
import { adjustment, planFor, suitable } from '../expression/plan.ts';
import {
  audience,
  rooms,
  sessionUrl,
  stepOf,
  wholeRun,
  type Step,
} from '../live/path.ts';
import { personal, progress, selected } from '../live/plan.ts';
import { dayStart, daysBetween } from '../store/weeks.ts';
import type { Activity, Inputs, Today } from './schedule.ts';

export type Milestone = {
  title: string;
  count: number;
  total: number;
  href: string;
  next: string;
};
export type Candidate = Activity & { priority: number; last?: number };

/** Ask each studio for its own next step. Keep the evidence rules in the studio. */
export function studios({ settings: s, rows, now }: Inputs, time: number, today: Today) {
  const options: Candidate[] = [];
  const milestones: Milestone[] = [];
  const day = dayStart(now);
  const { partner, audience: group, teacher } = today;
  const canPlayFor = (step: Step) =>
    !audience(step) || (step === 'friend' ? group || teacher : group);
  const pinned = s.concert?.pinned;
  const projects = new Set<string>();
  if (s.live?.active) projects.add(selected(s.live, undefined, s.songGoal).key);
  if (pinned) projects.add(pinned);
  for (const key of projects) {
    const p = selected(s.live, key, s.songGoal);
    const concert = key === pinned ? readiness(s, rows, p, now) : undefined;
    const live = concert?.live ?? progress(s.live, p, now);
    const { remaining: days, next, latest } = live;
    const soon = days !== undefined && days >= 0 && days <= 7;
    const urgent = soon && days <= 2;
    const date = !soon
      ? ''
      : days === 0
        ? 'Performance today'
        : days === 1
          ? 'Performance tomorrow'
          : 'Performance in ' + days + ' days';
    const label = p.title + (date ? ' · ' + date : '');
    const last = latest?.ts;
    // Reserve time for setup and a reflection. Use the pianist’s own previous
    // run length when available, even for a multi-work recital.
    const previousRun = live.runs.find(
      (r) => r.duration > 0 && r.didTask && r.outcome !== 'stopped'
    );
    const fits = time >= 30 && (!previousRun || previousRun.duration <= (time - 5) * 60);
    const run = (step: Step, why: string, priority: number) => {
      if (!canPlayFor(step) || (wholeRun(step) && !fits)) return;
      options.push({
        area: 'live',
        id: 'live:' + key + ':' + step,
        label,
        title: rooms[step].title,
        cue: live.retry?.step === step ? rooms[step].retry : rooms[step].goal,
        why,
        href: sessionUrl(key, step),
        priority,
        last,
        whole: wholeRun(step),
      });
    };
    if (s.live?.active && key === selected(s.live, undefined, s.songGoal).key) {
      milestones.push({
        title: 'Live performance',
        count: live.count,
        total: live.total,
        href: '#/live',
        next: p.title + ' · ' + live.title,
      });
    }
    if (concert) {
      const { next: task, invite, wait, supported, rejection, practised } = concert;
      milestones.push({
        title: 'Concert readiness',
        count: concert.count,
        total: concert.gates.length,
        href: concert.base,
        next: supported ? concert.title : task.action,
      });
      const step = stepOf(new URLSearchParams(task.href.split('?')[1]).get('step'));
      const needsExpert =
        !!invite || task.href.includes('&fresh') || task.href.includes('&review=');
      if (
        !wait &&
        !supported &&
        (!needsExpert || teacher) &&
        (invite ||
          (!live.playedToday &&
            time >= 10 &&
            (!step || (canPlayFor(step) && (!wholeRun(step) || fits)))))
      ) {
        options.push({
          area: 'concert',
          id: 'concert:' + key + ':' + task.href,
          label,
          title: task.action,
          cue: task.detail,
          why: concert.reason,
          href: task.href,
          priority: invite ? 130 : rejection && !practised ? 117 : needsExpert ? 94 : 57,
          last,
          whole: !!step && wholeRun(step),
        });
      }
    }
    if (live.rest || live.playedToday || live.today || concert?.wait) continue;
    if (soon) {
      // A date is not permission to book an audience, or to squeeze a recital into three minutes.
      const recovery =
        next && !wholeRun(next) && (live.retry || (!urgent && time >= 10))
          ? next
          : undefined;
      const step =
        time < 10
          ? (recovery ?? 'opening')
          : live.eventToday && group && fits
            ? 'stage'
            : (recovery ??
              (fits &&
              days > 0 &&
              (urgent || live.checks.slice(0, 4).every((c) => c.done))
                ? next && audience(next) && canPlayFor(next) && next !== 'stage'
                  ? next
                  : 'dress'
                : 'opening'));
      run(
        step,
        date +
          '. ' +
          (wholeRun(step)
            ? 'One uninterrupted run is enough.'
            : 'Keep it light. Finish on a familiar phrase.'),
        urgent ? 115 : 76
      );
    } else if (next && (time >= 10 || !wholeRun(next))) {
      if (wholeRun(next) && (!canPlayFor(next) || !fits)) {
        if (time >= 10)
          run('blank', 'Keep your recovery point familiar between performances.', 35);
      } else
        run(
          next,
          live.retry
            ? 'Return to the spot that interrupted your last take.'
            : 'Build confidence one rehearsal at a time.',
          live.retry ? 72 : audience(next) ? 91 : 48
        );
    }
  }
  if (s.independent?.active) {
    const q = artistryPlan(s.independent, now);
    const href = '#/artistry';
    const complete = q.count === q.total && !q.current;
    milestones.push({
      title: 'Independent artistry',
      href,
      count: q.count,
      total: q.total,
      next: complete ? 'Open your voice journal' : q.title,
    });
    if (time >= 10 && q.available) {
      const later = q.step === 'return';
      options.push({
        area: 'artistry',
        id: 'artistry:' + q.stage + ':' + q.step,
        label: 'Independent artistry',
        title: q.title,
        href,
        cue: later
          ? 'Close the app. Play from the score, then come back to reflect.'
          : (q.current?.source.title ?? 'Begin with music you’ve never studied.'),
        why: later
          ? 'Find out what stayed without prompts.'
          : q.current
            ? 'Continue where you left your score.'
            : 'Practise making your own musical decisions.',
        priority: later ? 69 : q.current ? 60 : 47,
        last: q.current?.updated ?? q.latest?.updated,
      });
    }
  }
  if (s.independence?.active) {
    const q = independencePlan(s.independence, now);
    milestones.push({
      title: 'Concert-level independence',
      href: q.href,
      count: q.completed,
      total: phases.length,
      next: q.summary,
    });
    if (q.available && time >= Math.max(10, q.minutes) && (!q.needsListener || group)) {
      const study = q.current ?? q.resume;
      const whole =
        q.id === 'piece' ||
        q.substep === 'dress' ||
        q.substep === 'debrief' ||
        q.id === 'recall';
      options.push({
        area: 'independence',
        id: ['independence', study?.started ?? 'new', q.substep].join(':'),
        title: q.title,
        label: 'Concert-level independence',
        href: q.href,
        cue: q.cue,
        whole,
        why:
          q.id === 'recall'
            ? 'Test your repair before opening your notes.'
            : q.id === 'stage'
              ? 'Compare complete performances on different days.'
              : study
                ? 'Continue your own rehearsal plan.'
                : 'Learn a whole piece without a model performance.',
        priority: q.needsListener ? 92 : q.id === 'recall' ? 69 : study ? 59 : 46,
        last: study?.updated ?? q.latest?.updated,
      });
    }
  }
  if (s.musicianship?.active) {
    const m = musicianshipPlan(s.musicianship, now);
    milestones.push({
      title: 'Advanced musicianship',
      count: m.count,
      total: m.total,
      href: '#/musicianship',
      next: m.title,
    });
    const pro = professionalPlan(s.musicianship, now);
    const selected = pro.selected;
    if (selected)
      milestones.push({
        title: 'Professional musicianship',
        count: pro.count,
        total: pro.list.length,
        href: professionalUrl,
        next: pro.title,
      });
    const last = Math.max(
      m.latest?.ts ?? 0,
      pro.latest?.ts ?? 0,
      ...pro.applications.map((a) => a.last?.ts ?? 0)
    );
    const resume = pro.project ? pro.project.started : pro.next?.draft;
    if (
      time >= 10 &&
      selected &&
      pro.href &&
      (resume || last < day) &&
      (resume || (!m.next.draft && !m.project))
    ) {
      const project = pro.project;
      const due = pro.next?.due;
      options.push({
        area: 'musicianship',
        id:
          'musicianship:' +
          (project ? 'application-' + project.i : 'brief-' + pro.next!.brief.id),
        label: project
          ? 'In a piece'
          : resume
            ? 'Continue your brief'
            : due
              ? 'New passage'
              : 'Professional musicianship',
        title: pro.title,
        cue: pro.cue,
        href: pro.href,
        why: project
          ? 'Apply your decisions to a whole passage and listen for the result.'
          : due
            ? 'Try the same skill in a new key with a different request.'
            : 'Interpret a score, adapt to a changing request and make an idea of your own.',
        priority: resume ? 72 : project?.started ? 70 : due ? 67 : 51,
        last: resume ? undefined : last || undefined,
      });
    } else if (time >= 10 && m.available && (last < day || m.next.draft)) {
      const goal = m.project
        ? 'Repertoire project'
        : m.next.draft
          ? 'Continue your study'
          : m.next.due
            ? 'Another key'
            : 'Advanced musicianship';
      options.push({
        area: 'musicianship',
        id: 'musicianship:' + (m.project ? 'project-' + m.project.i : m.next.study.id),
        label: goal,
        title: m.title,
        cue: m.hint,
        why: m.project
          ? 'You’ve explored all four studies in this chapter.'
          : m.next.due
            ? 'A later check in a new key tests what stuck.'
            : 'Connect your ear, analysis and interpretation to a line of your own.',
        href: m.href,
        priority: m.next.draft ? 72 : m.next.due ? 67 : 49,
        last: m.next.draft ? undefined : m.latest?.ts,
      });
    }
  }
  if (s.ensemble?.active) {
    const q = journey(s.ensemble, now);
    const ready =
      partner &&
      time >= 30 &&
      q.chapters.find((c) => c.ready && !c.waiting && !c.done && !c.next);
    const c = ready || q.next;
    milestones.push({
      title: 'Ensemble',
      count: q.count,
      total: q.total,
      href: '#/ensemble',
      next: c?.title ?? 'Revisit a study',
    });
    if (c && time >= 10) {
      const role = roles[c.room];
      const task = c.next ?? c.review;
      if (ready) {
        options.push({
          area: 'ensemble',
          id: 'ensemble:' + c.room,
          label: role.name,
          title: role.final,
          cue: role.challenge,
          why: 'Your partner is here and the studies are ready.',
          href: stageUrl(c.room),
          last: c.latest?.ts,
          priority: 99,
          whole: true,
        });
      } else if (task) {
        options.push({
          area: 'ensemble',
          id: 'ensemble:' + task.t.id,
          label: role.name + (partner ? ' · Together' : ' · Solo'),
          title: task.t.title,
          why: partner
            ? 'Make the most of this rehearsal together.'
            : 'Learn your cues before meeting your partner.',
          cue: task.retry && task.last ? advice(task.last, task.t) : task.t.focus,
          href: task.href + (partner ? '&live' : '&solo'),
          last: c.latest?.ts,
          priority: partner ? 95 : task.retry ? 70 : 45,
        });
      }
    }
  }
  const expression = s.musicality?.expression;
  if (expression?.active) {
    const q = planFor(expression, now);
    const { next: n, concert: c } = q;
    milestones.push({
      title: 'Expression',
      count: q.count,
      total: q.total,
      href: q.url,
      next: q.title,
    });
    if (
      time >= 30 &&
      c &&
      !n?.retry &&
      expression.instrument === 'full' &&
      (teacher || c.teacher || !c.days)
    ) {
      options.push({
        area: 'expression',
        id: 'expression:' + c.work.id,
        label: c.kind + ' · Whole work',
        title: c.work.name,
        cue: 'Carry your two contrasts through the whole work. Listen to the final release.',
        why: 'Your two readings are ready to put together.',
        href: c.href,
        priority: teacher ? 93 : 59,
        last: q.latest?.ts,
        whole: true,
      });
    } else if (
      n &&
      time >= 10 &&
      (!expression.instrument || suitable(n.topic, expression.instrument))
    ) {
      options.push({
        area: 'expression',
        id: 'expression:' + n.topic.id,
        label: 'Expressive control',
        title: n.topic.title,
        cue: adjustment(n) ?? (n.fresh ? n.topic.carry : n.topic.isolate),
        why: n.topic.question,
        href: n.href,
        priority: n.retry ? 70 : n.fresh ? 56 : 46,
        last: q.latest?.ts,
      });
    }
  }
  if (s.diploma?.active) {
    const q = diplomaPlan(s, rows, now);
    const n = q.next ?? q.due;
    const history = s.coach?.history?.filter((h) => h.ts <= now) ?? [];
    const nextConcert =
      q.finished &&
      !pinned &&
      !s.live?.projects?.some((p) => p.key === personal(recitalTitle)) &&
      !history.some((h) => h.id === 'diploma:concert' && h.outcome === 'steady');
    milestones.push({
      title: 'Diploma',
      count: q.count + Number(q.final.passed),
      total: q.pieces.length + 1,
      href: studioUrl(),
      next: nextConcert
        ? 'Check concert readiness'
        : q.finished
          ? 'Programme performed'
          : (q.next?.work.name ?? 'Full recital'),
    });
    if (nextConcert && time >= 10 && !q.due?.repair) {
      options.push({
        area: 'diploma',
        id: 'diploma:concert',
        title: 'Check your recital readiness',
        label: 'Diploma complete',
        cue: 'Keep the same six works. Confirm the order and choose a point to restart from.',
        why: 'Your performances are saved. Check which independent evidence you still need.',
        href: '#/concert?diploma',
        priority: 78,
      });
    } else if (
      !q.next &&
      !q.finished &&
      !q.final.today &&
      time >= 60 &&
      (teacher || (group && (q.final.teacher || !q.final.days)))
    ) {
      options.push({
        area: 'diploma',
        id: 'diploma:recital',
        label: 'Diploma',
        title: 'Perform the programme',
        cue: 'Set your order, then play without restarting. Ask for one observation.',
        why: 'All concert works are ready.',
        href: '#/diploma?recital',
        priority: 98,
        whole: true,
      });
    } else if (!q.next && !q.finished && !q.final.today && time >= 10 && !q.due?.repair) {
      // A short solo visit can prepare the programme without recording
      // another full performance or repeating yesterday's starting point.
      const w = programme.find(
        (work) =>
          !history.some(
            (h) => h.id === 'diploma:start:' + work.id && daysBetween(h.ts, now) < 7
          )
      );
      if (w)
        options.push({
          area: 'diploma',
          id: 'diploma:start:' + w.id,
          title: w.name,
          label: 'Recital · Memory start',
          cue:
            'Begin at bar ' + w.recover + ' without a run-up. Play into the next phrase.',
          why:
            q.final.days && !q.final.teacher
              ? 'Save your next whole recital for a teacher.'
              : 'Save the full recital for a longer session with a listener.',
          href: barUrl(w, w.recover),
          priority: 50,
        });
    } else if (n && !n.pending && time >= 10) {
      const { work: w, runs, repair } = n;
      const id = 'diploma:' + w.id;
      const rehearsed =
        repair &&
        s.coach?.history?.some(
          (h) =>
            h.id === id + ':repair' &&
            h.ts > repair.ts &&
            h.ts < day &&
            h.outcome === 'steady'
        );
      const perform =
        n.prepared &&
        (!repair || rehearsed) &&
        !runs.today &&
        time >= 30 &&
        (!runs.days || runs.heard || teacher || group);
      const fix = repair && !perform;
      const bar = repair?.bar ?? w.recover;
      if (perform || fix || !n.prepared) {
        options.push({
          area: 'diploma',
          id: id + (perform ? ':run' : fix ? ':repair' : ':section'),
          label: 'Diploma · ' + n.status,
          title: w.name,
          cue: perform
            ? 'Play through once without help. Save a review at the end.'
            : fix
              ? repair.note || 'Rejoin at bar ' + bar + '.'
              : (n.next?.look ?? w.question),
          why: perform
            ? 'All sections are ready for a complete take.'
            : fix
              ? 'Return to the spot from your last review.'
              : 'Connect one passage before adding the next.',
          href: perform
            ? studioUrl(w.id) + '&step=perform'
            : fix
              ? barUrl(w, bar)
              : lessonUrl(w, n.next?.id),
          priority: perform ? (teacher || group ? 94 : 64) : fix ? 73 : 42,
          last: runs.last?.ts,
          whole: !!perform,
        });
      }
    }
  }
  return { options, milestones };
}
