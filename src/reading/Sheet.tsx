import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Note } from 'tonal';
import { Bass, Treble } from '../curriculum/Staff.tsx';
import { timeOf, type Mark, type Score, type Staff } from './music.ts';

function ordinate(name: string, staff: 'treble' | 'bass') {
  const note = Note.get(name);
  return 40 - 5 * (note.oct! * 7 + note.step - (staff === 'treble' ? 30 : 18));
}

function Sign({ symbol, x, y }: { symbol: string; x: number; y: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'} fill="currentColor">
      {symbol === '#' ? (
        <path d="M-3 -10h1.3v22H-3zM2 -12h1.3v22H2zM-5 -4l10 -3v3l-10 3zM-5 3l10 -3v3l-10 3z" />
      ) : symbol === 'b' ? (
        <path
          fillRule="evenodd"
          d="M-3 -14h1.4v12Q7 -7 4 1Q3 4 -3 7zM-1.6 0v5Q4 -1 0 -1Z"
        />
      ) : (
        <path
          d="M-3.6 -12h1.3v7l6 -2v19H2.4V5l-6 2ZM-2.3 -2v6l4.7 -1.6v-6Z"
          fillRule="evenodd"
        />
      )}
    </g>
  );
}

function NoteRest({ length, bar }: { length: number; bar: boolean }) {
  // A whole rest hangs from its line, a half rest sits on the one below.
  if (bar || length >= 8)
    return (
      <rect
        x="-7"
        y={bar || length >= 12 ? 10 : 15}
        width="14"
        height="5"
        fill="currentColor"
      />
    );
  if (length < 4)
    return (
      <g fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d={length === 1 ? 'M5 11L-2 38' : 'M5 11L0 28'} />
        {(length === 1 ? [11, 19] : [11]).map((y) => (
          <g key={y} transform={'translate(' + (11 - y) * 0.26 + ' ' + y + ')'}>
            <path d="M5 0Q1 5 -3 2" />
            <circle cx="-3.5" cy="0.8" r="1.6" fill="currentColor" />
          </g>
        ))}
      </g>
    );
  return (
    <path
      d="M-4 4L4 14L0 21L5 27Q-4 23 -1 35Q-11 24 1 24L-5 18L0 11Z"
      fill="currentColor"
    />
  );
}

type Head = { name: string; y: number; symbol: string; shift: number; slot: number };
type Glyph = Mark & { heads: Head[]; written: number };
type Clef = Staff;

const clefAt = (score: Score, staff: Staff, bar: number): Clef =>
  score.page.clefs?.[staff]?.[bar] ?? staff;

const altered = (signature: number) =>
  (signature < 0 ? 'BEADGCF' : 'FCGDAEB').slice(0, Math.abs(signature));

/** Every sign in a bar of one staff, with accidentals carried in time order. */
function lay(events: Mark[], signature: number, clef: Clef): Glyph[] {
  const memory = new Map<string, string>();
  const signed = altered(signature);
  const all = events
    .toSorted((a, b) => a.tick - b.tick)
    .map((m): Glyph => {
      const heads = m.names
        .map((name): Head => {
          const n = Note.get(name);
          const line = n.letter + n.oct;
          const expected =
            memory.get(line) ??
            (signed.includes(n.letter) ? (signature < 0 ? 'b' : '#') : '');
          const held = m.tie || m.tied?.includes(name);
          if (!held) memory.set(line, n.acc);
          return {
            name,
            y: ordinate(name, clef),
            symbol: held || n.acc === expected ? '' : n.acc || 'natural',
            shift: 0,
            slot: 0,
          };
        })
        .sort((a, b) => b.y - a.y);
      return { ...m, heads, written: m.value ?? m.length };
    });
  for (const m of all) {
    // Neighbours a step apart sit on either side of the stem.
    for (const [i, h] of m.heads.entries())
      if (i && m.heads[i - 1]!.y - h.y < 6 && !m.heads[i - 1]!.shift) h.shift = 11;
    // Signs that would touch step out to the left.
    const signs = all
      .filter((o) => o.tick === m.tick)
      .flatMap((o) => o.heads.filter((h) => h.symbol));
    if (m === all.find((o) => o.tick === m.tick)) {
      const rows: number[] = [];
      for (const h of signs.sort((a, b) => a.y - b.y)) {
        let slot = rows.findIndex((y) => h.y - y >= 25);
        if (slot < 0) slot = rows.length;
        rows[slot] = h.y;
        h.slot = slot;
      }
    }
    // Two voices a step apart, or sharing a line with different values.
    const other = m.voice === -1 && all.find((o) => o.tick === m.tick && o.voice === 1);
    if (other && other.heads.length && m.heads.length) {
      const gap = Math.min(
        ...m.heads.flatMap((h) => other.heads.map((o) => Math.abs(h.y - o.y)))
      );
      const same = m.written >= 8 === other.written >= 8;
      if (gap === 5 || (gap === 0 && !same)) for (const h of m.heads) h.shift += 12;
    }
  }
  return all;
}

/** Notes joined by a beam share one group. A voice is beamed on its own. */
function groupsOf(all: Glyph[], unit: number) {
  // In 3/8 a run of sixteenths is beamed across the bar.
  const beat = (n: Mark) => Math.floor(n.tick / (unit === 2 ? 6 : unit) + 0.001);
  const groups: Glyph[][] = [];
  const lanes = new Map<number, Glyph[]>();
  for (const m of all) lanes.set(m.voice ?? 0, [...(lanes.get(m.voice ?? 0) ?? []), m]);
  for (const lane of lanes.values()) {
    let end = -1;
    for (const note of lane) {
      const previous = groups.at(-1)?.at(-1);
      if (
        note !== lane[0] &&
        previous?.heads.length &&
        note.heads.length &&
        note.written < 4 &&
        previous.written < 4 &&
        previous.tuplet === note.tuplet &&
        Math.abs(end - note.tick) < 0.01 &&
        beat(previous) === beat(note)
      )
        groups.at(-1)!.push(note);
      else groups.push([note]);
      end = note.tick + note.length;
    }
  }
  return groups;
}

const beams = (written: number) =>
  written >= 4 ? 0 : written >= 2 ? 1 : written >= 1 ? 2 : written >= 0.5 ? 3 : 4;
/** Where the stems of a group end, and where its finger numbers go. */
function span(group: Glyph[]) {
  const ys = group.flatMap((g) => g.heads.map((h) => h.y));
  const top = Math.min(...ys),
    bottom = Math.max(...ys);
  const { voice } = group[0]!;
  const up = voice ? voice > 0 : (top + bottom) / 2 > 20;
  const reach = 31 + Math.max(0, Math.max(...group.map((g) => beams(g.written))) - 2) * 5;
  return { top, bottom, up, end: up ? top - reach : bottom + reach };
}
type Shape = ReturnType<typeof span>;
const fingerLine = ({ top, bottom, up, end }: Shape, staff: Staff, voice?: number) =>
  (voice ? voice > 0 : staff === 'treble')
    ? Math.min(-9, (up ? end : top) - 9)
    : Math.max(57, (up ? bottom : end) + 17);

/** How far a line of music reaches above and below its staff. */
function reach(score: Score, bars: number[], staff: Staff) {
  let high = -14,
    low = 48;
  for (const bar of bars) {
    const all = lay(
      score.marks.filter((m) => m.bar === bar && m.staff === staff),
      score.page.signature,
      clefAt(score, staff, bar)
    );
    for (const group of groupsOf(all, score.page.unit)) {
      if (!group[0]!.heads.length) continue;
      const shape = span(group);
      const whole = group.every((g) => g.written >= 16);
      high = Math.min(high, whole ? shape.top - 8 : Math.min(shape.top - 8, shape.end));
      low = Math.max(
        low,
        whole ? shape.bottom + 8 : Math.max(shape.bottom + 8, shape.end)
      );
      if (group.some((g) => g.fingers)) {
        const y = fingerLine(shape, staff, group[0]!.voice);
        high = Math.min(high, y - 11);
        low = Math.max(low, y + 3);
      }
      if (group.some((g) => g.signs?.some((x) => x !== 'dot' && x.length > 1)))
        high = Math.min(high, shape.top - 34);
    }
  }
  return { high, low };
}

function Ornament({ sign, y }: { sign: string; y: number }) {
  if (sign === 'tr')
    return (
      <text
        y={y}
        textAnchor="middle"
        fontSize="15"
        fontStyle="italic"
        fontFamily="Georgia"
      >
        tr
      </text>
    );
  if (sign === 'ferm')
    return (
      <g transform={'translate(0 ' + y + ')'}>
        <path
          d="M-10 0A10 10 0 0 1 10 0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle cy="-2" r="1.8" fill="currentColor" />
      </g>
    );
  if (sign.length < 2) return null;
  const wave =
    sign === 'turn'
      ? 'M-8 0C-8 -6 -2 -6 0 -2S8 2 8 -4'
      : 'M-9 -1L-5 -5L-1 -1L3 -5L7 -1' + (sign === 'mord' ? 'M-1 -8V3' : '');
  return (
    <path
      d={wave}
      transform={'translate(0 ' + y + ')'}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  );
}

/** Columns shared by both staves of a bar. */
function columns(score: Score, bar: number, width: number, lead: number) {
  const { page } = score;
  const length = page.unit * page.meter;
  const marks = score.marks.filter((m) => m.bar === bar);
  const ticks = Array.from(new Set(marks.map((m) => m.tick))).sort((a, b) => a - b);
  // Small notes need room in front of the note they lead to.
  const extra = ticks.map((t) =>
    Math.max(
      0,
      ...marks.filter((m) => m.tick === t).map((m) => (m.grace?.length ?? 0) * 11)
    )
  );
  const spare = width - 30 - lead - extra.reduce((a, b) => a + b, 0);
  const padding = Math.min(28, Math.max(9, spare / ticks.length));
  const free = Math.max(0, spare - padding * ticks.length);
  return (tick: number) => {
    const i = ticks.indexOf(tick);
    const before = extra.slice(0, i + 1).reduce((a, b) => a + b, 0);
    return 24 + lead + before + i * padding + (tick * free) / length;
  };
}

function Bar({
  score,
  bar,
  staff,
  width,
  lead,
  active,
  fade,
}: {
  score: Score;
  bar: number;
  staff: Staff;
  width: number;
  lead: number;
  active?: number;
  fade: boolean;
}) {
  const { page } = score;
  const length = page.unit * page.meter;
  const all = lay(
    score.marks.filter((m) => m.bar === bar && m.staff === staff),
    page.signature,
    clefAt(score, staff, bar)
  );
  const x = columns(score, bar, width, lead);
  // Print a triplet’s number once, then trust the pattern.
  const before = score.marks.some(
    (m) => m.bar === bar - 1 && m.staff === staff && m.tuplet
  );
  return (
    <>
      {groupsOf(all, page.unit).map((group, g) => {
        const first = group[0]!;
        const key = (first.voice ?? 0) + '/' + first.tick + '/' + g;
        if (!first.heads.length) {
          const bare = first.length === length;
          return (
            <g
              key={key}
              transform={
                'translate(' +
                (bare ? (width + lead) / 2 : x(first.tick)) +
                ' ' +
                (first.voice ? -first.voice * 15 : 0) +
                ')'
              }
            >
              <NoteRest length={first.written} bar={bare} />
            </g>
          );
        }
        const shape = span(group);
        const { up, end } = shape;
        const stem = up ? 5.3 : -5.3;
        const beam = group.length > 1;
        const place = (n: Glyph) => x(n.tick) + (n.voice === -1 ? n.heads[0]!.shift : 0);
        const most = Math.max(...group.map((n) => beams(n.written)));
        const last = group.at(-1)!;
        return (
          <g key={key}>
            {beam &&
              Array.from({ length: most }, (_, level) => {
                const y = end + (up ? 1 : -1) * level * 6.4;
                const runs: [number, number][] = [];
                for (const [i, n] of group.entries()) {
                  if (beams(n.written) <= level) continue;
                  const at = place(n) + stem;
                  // Under a long 3/8 beam the shorter ones restart on each beat.
                  const split =
                    page.unit === 2 &&
                    level > 0 &&
                    n.written < 1 &&
                    Number.isInteger(n.tick / page.unit);
                  if (i && !split && beams(group[i - 1]!.written) > level)
                    runs.at(-1)![1] = at;
                  else runs.push([at, at]);
                }
                return runs.map(([from, to]) => {
                  // A lone short note keeps a stub that points into the group.
                  const stub = from === to ? (from > place(first) + stem ? -8 : 8) : 0;
                  return (
                    <path
                      key={level + '/' + from}
                      d={
                        'M' +
                        (Math.min(from, from + stub) - 0.8) +
                        ' ' +
                        y +
                        'H' +
                        (Math.max(to, from + stub) + 0.8)
                      }
                      stroke="currentColor"
                      strokeWidth="4.2"
                    />
                  );
                });
              })}
            {first.tuplet && beam && !before && (
              // Give way to a finger number in the same place.
              <text
                x={(place(first) + place(last)) / 2 + (beam ? stem : 0)}
                y={up ? end - 7 : end + 15}
                textAnchor="middle"
                fontSize="12"
                fontStyle="italic"
                fontFamily="Georgia"
                fill="currentColor"
                opacity={
                  group[(group.length - 1) >> 1]!.fingers && group.length % 2 ? 0 : 0.7
                }
              >
                {first.tuplet}
              </text>
            )}
            {group.map((mark) => {
              const { heads, tick, length, written, tie, fingers } = mark;
              const time = (bar - score.start) * page.meter + tick / page.unit;
              const current =
                !tie && active !== undefined && Math.abs(time - active) < 0.001;
              const hollow = written >= 8;
              const whole = written >= 16;
              const dots = [0.75, 1.5, 3, 6, 12, 24].includes(written)
                ? 1
                : [3.5, 7, 14].includes(written)
                  ? 2
                  : 0;
              const filled = current ? '#9b4a0a' : 'currentColor';
              const fingerY = fingerLine(shape, staff, mark.voice);
              const extremes = heads.map((h) => h.y);
              const from = Math.min(
                -26,
                Math.min(...extremes) - 12,
                fingers ? fingerY - 14 : 0
              );
              const to = Math.max(
                68,
                Math.max(...extremes) + 12,
                fingers ? fingerY + 6 : 0
              );
              const next = all.find(
                (n) =>
                  Math.abs(n.tick - tick - length) < 0.01 &&
                  (n.voice ?? 0) === (mark.voice ?? 0) &&
                  (n.tie || n.tied)
              );
              const crosses = tick + length > page.unit * page.meter - 0.01;
              const later = crosses
                ? score.marks.find(
                    (n) =>
                      n.bar === bar + 1 &&
                      n.tick < 0.01 &&
                      n.staff === staff &&
                      (n.tie || n.tied) &&
                      n.names.some((name) => heads.some((h) => h.name === name))
                  )
                : undefined;
              const onto = next ?? later;
              const top = Math.min(...extremes);
              return (
                <g
                  key={tick}
                  transform={'translate(' + x(tick) + ' 0)'}
                  opacity={fade && active !== undefined && time < active ? 0.14 : 1}
                >
                  {current && (
                    <g>
                      <rect
                        x="-13"
                        width="26"
                        y={from}
                        height={to - from}
                        rx="8"
                        fill="#f6bd51"
                        opacity=".34"
                      />
                      {from === -26 && <path d="M-4 -32h8l-4 5z" fill="#a95d19" />}
                    </g>
                  )}
                  {mark.grace?.map((names, i, { length: n }) => (
                    <g
                      key={i}
                      transform={'translate(' + (-13 - (n - i) * 11) + ' 0)'}
                      fill="currentColor"
                    >
                      {names.map((name) => {
                        const y = ordinate(name, clefAt(score, staff, bar));
                        const { acc, letter } = Note.get(name);
                        const usual = altered(page.signature).includes(letter)
                          ? page.signature < 0
                            ? 'b'
                            : '#'
                          : '';
                        return (
                          <g key={name}>
                            <ellipse
                              rx="4"
                              ry="3"
                              cy={y}
                              transform={'rotate(-19 0 ' + y + ')'}
                            />
                            <path
                              d={'M3.4 ' + y + 'V' + (y - 22)}
                              stroke="currentColor"
                            />
                            {(y < -5 || y > 45) && (
                              <path
                                d={'M-6 ' + (y < 0 ? -10 : 50) + 'h12'}
                                stroke="currentColor"
                              />
                            )}
                            {acc !== usual && (
                              <g transform="translate(-3 0) scale(.72)">
                                <Sign x={-9} y={y / 0.72} symbol={acc || 'natural'} />
                              </g>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  ))}
                  {fingers && (
                    <text
                      y={fingerY}
                      textAnchor="middle"
                      fontSize="14"
                      fontWeight="600"
                      letterSpacing=".09em"
                      fill="#8c5313"
                    >
                      {fingers}
                    </text>
                  )}
                  {mark.signs?.map((sign) =>
                    sign === 'dot' ? (
                      <circle
                        key={sign}
                        cy={up ? Math.max(...extremes) + 11 : top - 11}
                        r="1.9"
                        fill="currentColor"
                      />
                    ) : (
                      <Ornament
                        key={sign}
                        sign={sign}
                        y={
                          fingers && staff === 'treble'
                            ? fingerY - 14
                            : Math.min(-12, (up ? end : top) - 10)
                        }
                      />
                    )
                  )}
                  {heads.map(({ name, symbol, y, shift, slot }) => (
                    <g
                      key={y}
                      transform={shift ? 'translate(' + shift + ' 0)' : undefined}
                    >
                      {Array.from({ length: 9 }, (_, i) => [-10 - i * 10, 50 + i * 10])
                        .flat()
                        .filter((line) => (line < 0 ? line >= y : line <= y))
                        .map((line) => (
                          <path
                            key={line}
                            d={'M-10 ' + line + 'h20'}
                            stroke="currentColor"
                            strokeWidth="1.25"
                          />
                        ))}
                      {symbol && (
                        <Sign x={-14 - slot * 10 - shift} y={y} symbol={symbol} />
                      )}
                      <ellipse
                        rx={whole ? 7 : 6}
                        ry="4.4"
                        cy={y}
                        transform={'rotate(-19 0 ' + y + ')'}
                        fill={filled}
                      />
                      {hollow && (
                        <ellipse
                          rx={whole ? 3 : 4.3}
                          ry={whole ? 3.9 : 2.3}
                          cy={y}
                          transform={'rotate(-28 0 ' + y + ')'}
                          fill={current ? '#fbe2ad' : '#faf6ec'}
                        />
                      )}
                      {Array.from({ length: dots }, (_, i) => (
                        <circle
                          key={i}
                          cx={(heads.some((h) => h.shift > shift) ? 22 : 11) + i * 5}
                          cy={y % 10 === 0 ? y - 5 : y}
                          r="1.75"
                          fill={filled}
                        />
                      ))}
                      {onto?.names.includes(name) &&
                        (onto.tie || onto.tied?.includes(name)) &&
                        (() => {
                          const run =
                            (next ? x(next.tick) : width + 16 - shift) -
                            x(tick) -
                            10 -
                            shift;
                          const under = mark.voice ? mark.voice < 0 : up;
                          return (
                            <path
                              d={
                                'M5 ' +
                                (y + (under ? 6 : -6)) +
                                'q' +
                                run / 2 +
                                ' ' +
                                (under ? 10 : -10) +
                                ' ' +
                                run +
                                ' 0'
                              }
                              stroke={filled}
                              strokeWidth="1.65"
                              fill="none"
                            />
                          );
                        })()}
                    </g>
                  ))}
                  {!whole && (
                    <path
                      d={
                        'M' +
                        (stem + (mark.voice === -1 ? heads[0]!.shift : 0)) +
                        ' ' +
                        (up ? heads[0]!.y : heads.at(-1)!.y) +
                        'V' +
                        end
                      }
                      stroke={filled}
                      strokeWidth="1.6"
                    />
                  )}
                  {!beam &&
                    Array.from({ length: beams(written) }, (_, i) => i * 8).map(
                      (drop) => (
                        <path
                          key={drop}
                          transform={
                            'translate(' +
                            (stem + (mark.voice === -1 ? heads[0]!.shift : 0)) +
                            ' ' +
                            (end + (up ? drop : -drop)) +
                            ') scale(1 ' +
                            (up ? 1 : -1) +
                            ')'
                          }
                          d="M0 0C2 8 15 10 8 24Q10 13 0 8Z"
                          fill={filled}
                        />
                      )
                    )}
                </g>
              );
            })}
          </g>
        );
      })}
    </>
  );
}

/** Slurs show where the hand stays joined and where it lifts. */
function Slurs({
  score,
  bars,
  staff,
  width,
  indent,
  barWidth,
  leads,
}: {
  score: Score;
  bars: number[];
  staff: Staff;
  width: number;
  indent: number;
  barWidth: number;
  leads: number[];
}) {
  const open = new Map<number, { x: number; y: number; above: boolean; peak: number }>();
  const curves: string[] = [];
  const draw = (
    a: { x: number; y: number; above: boolean; peak: number },
    x: number,
    y: number
  ) => {
    const s = a.above ? -1 : 1;
    const lift = Math.min(26, 8 + (x - a.x) * 0.06);
    const far = a.above ? Math.min(a.peak, a.y, y) : Math.max(a.peak, a.y, y);
    const bend = far + s * lift;
    curves.push(
      `M${a.x} ${a.y}C${a.x + (x - a.x) * 0.25} ${bend} ${a.x + (x - a.x) * 0.75} ${bend} ${x} ${y}`
    );
  };
  for (const [j, bar] of bars.entries()) {
    const all = lay(
      score.marks.filter((m) => m.bar === bar && m.staff === staff),
      score.page.signature,
      clefAt(score, staff, bar)
    );
    const at = columns(score, bar, barWidth, leads[j]!);
    const shapes = new Map(
      groupsOf(all, score.page.unit).flatMap((g) =>
        g[0]!.heads.length ? g.map((m) => [m, span(g)] as const) : []
      )
    );
    for (const m of all) {
      const shape = shapes.get(m);
      if (!shape) continue;
      const lane = m.voice ?? 0;
      const x = indent + barWidth * j + at(m.tick);
      const ys = m.heads.map((h) => h.y);
      const edge = (above: boolean) =>
        above ? Math.min(...ys) - 9 : Math.max(...ys) + 9;
      const slur = open.get(lane);
      if (slur)
        slur.peak = slur.above
          ? Math.min(slur.peak, edge(true))
          : Math.max(slur.peak, edge(false));
      if (m.signs?.includes(')')) {
        if (slur) draw(slur, x, edge(slur.above));
        open.delete(lane);
      }
      if (m.signs?.includes('(')) {
        const above = lane ? lane > 0 : !shape.up;
        open.set(lane, { x, y: edge(above), above, peak: edge(above) });
      }
    }
  }
  for (const slur of open.values()) draw(slur, width - 8, slur.peak);
  return (
    <>
      {curves.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          opacity=".5"
        />
      ))}
    </>
  );
}

function System({
  score,
  bars,
  width,
  active,
  fade,
}: {
  score: Score;
  bars: number[];
  width: number;
  active?: number;
  fade: boolean;
}) {
  const { signature, staves } = score.page;
  const [upper, lower] = timeOf(score.page);
  const first = score.page.first ?? 1;
  const lines = staves.filter((s) => score.part === 'both' || s === score.part);
  const grand = lines.length > 1;
  const reaches = lines.map((staff) => reach(score, bars, staff));
  // Leave the usual room, and more where notes climb far off the staff.
  const top = Math.max(39, 14 - reaches[0]!.high);
  const gap = grand ? Math.max(99, reaches[0]!.low - reaches[1]!.high + 14) : 0;
  const height = top + gap + Math.max(80, reaches.at(-1)!.low + 14);
  const indent = 76 + Math.abs(signature) * 12;
  const barWidth = (width - indent - 7) / bars.length;
  const turns = (staff: Staff, bar: number) =>
    bar !== bars[0] && clefAt(score, staff, bar) !== clefAt(score, staff, bar - 1);
  const leads = bars.map((bar) => (lines.some((staff) => turns(staff, bar)) ? 26 : 0));
  return (
    <svg
      className="read-system"
      data-grand={grand}
      viewBox={[0, 0, width, height].join(' ')}
      style={{ maxWidth: width * 1.52 }}
      role="img"
      aria-label={
        'Bars ' +
        (bars[0]! + first) +
        ' to ' +
        (bars.at(-1)! + first) +
        ', ' +
        lines.join(' and ') +
        ', ' +
        score.page.key +
        ', ' +
        upper +
        '/' +
        lower
      }
    >
      {lines.map((staff, i) => {
        const clef = clefAt(score, staff, bars[0]!);
        const ys =
          signature < 0 ? [20, 5, 25, 10, 30, 15, 35] : [0, 15, -5, 10, 25, 5, 20];
        return (
          <g key={staff} transform={'translate(1 ' + (top + i * gap) + ')'}>
            {[0, 10, 20, 30, 40].map((y) => (
              <path
                key={y}
                d={'M0 ' + y + 'H' + (width - 6)}
                stroke="currentColor"
                opacity=".69"
                strokeWidth="1"
              />
            ))}
            {clef === 'treble' ? <Treble /> : <Bass />}
            {ys.slice(0, Math.abs(signature)).map((y, j) => (
              <Sign
                key={y}
                x={51 + j * 12}
                y={y + (clef === 'bass' ? 10 : 0)}
                symbol={signature < 0 ? 'b' : '#'}
              />
            ))}
            {bars[0] === score.start && (
              <g
                fontFamily="Georgia,serif"
                fontWeight="bold"
                fontSize="23"
                fill="currentColor"
              >
                <text x={indent - 21} y={19}>
                  {upper}
                </text>
                <text x={indent - 21} y={39}>
                  {lower}
                </text>
              </g>
            )}
            {!i && <path d={'M0 0v' + (gap + 40)} stroke="currentColor" />}
            <Slurs
              score={score}
              bars={bars}
              staff={staff}
              width={width}
              indent={indent}
              barWidth={barWidth}
              leads={leads}
            />
            {bars.map((bar, j) => (
              <g key={bar} transform={'translate(' + (indent + barWidth * j) + ' 0)'}>
                {!i && score.bars > 1 && bar + first > 0 && (
                  <text
                    y="-23"
                    x="-1"
                    fontSize="11"
                    fontWeight="600"
                    fill="currentColor"
                    opacity=".56"
                  >
                    {bar + first}
                  </text>
                )}
                {turns(staff, bar) && (
                  <g transform="translate(4 7) scale(.66)">
                    {clefAt(score, staff, bar) === 'treble' ? <Treble /> : <Bass />}
                  </g>
                )}
                <Bar
                  score={score}
                  bar={bar}
                  staff={staff}
                  width={barWidth}
                  lead={leads[j]!}
                  active={active}
                  fade={fade}
                />
                {!i && (
                  <path
                    d={'M' + barWidth + ' 0v' + (gap + 40)}
                    stroke="currentColor"
                    strokeWidth={bar === score.start + score.bars - 1 ? 3 : 1.1}
                  />
                )}
                {bar === score.start + score.bars - 1 && (
                  <path d={'M' + (barWidth - 5) + ' 0v40'} stroke="currentColor" />
                )}
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function Sheet({
  score,
  bar,
  active,
  fade = false,
  whole = false,
}: {
  score: Score;
  bar: number;
  active?: number;
  fade?: boolean;
  /** Every line at once, for looking a page over before playing it. */
  whole?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [space, resize] = useState(840);
  useEffect(() => {
    const observer = new ResizeObserver((entries) =>
      resize(entries[0]!.contentRect.width)
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  // Size a line by its busiest bar, so quick notes keep their distance.
  const busiest = useMemo(() => {
    const ticks = new Map<number, Set<number>>();
    for (const m of score.marks)
      ticks.set(m.bar, (ticks.get(m.bar) ?? new Set()).add(m.tick));
    return Math.max(...[...ticks.values()].map((t) => t.size));
  }, [score]);
  const roomy = busiest > 11 ? Math.min(2.6, busiest / 9) : 1;
  const dense =
    roomy > 1 ||
    score.marks.some((m) => (score.page.unit === 2 ? m.length < 1 : m.length === 1));
  const capacity = Math.max(
    1,
    Math.min(score.bars, 4, Math.floor((space - 66) / ((dense ? 287 : 210) * roomy)))
  );
  // Keep a four-bar page balanced when only three bars fit on a line.
  const perLine = whole && score.bars === 4 && capacity === 3 ? 2 : capacity;
  const total = Math.ceil(score.bars / perLine);
  const shown = whole ? total : Math.min(total, 2);
  const first = Math.min(
    Math.floor((bar - score.start) / perLine),
    Math.max(0, total - shown)
  );
  const lines = Array.from({ length: shown }, (_, i) => {
    const from = (i + first) * perLine;
    return Array.from(
      { length: Math.min(perLine, score.bars - from) },
      (_, j) => score.start + from + j
    );
  });
  return (
    <div className="read-sheet" ref={ref}>
      {lines.map((bars) => (
        <System
          score={score}
          key={bars[0]}
          bars={bars}
          width={Math.max(
            (dense ? 384 : 240) * Math.min(roomy, 1.7) * perLine + 92,
            Math.min(820, space)
          )}
          active={active}
          fade={fade}
        />
      ))}
    </div>
  );
}

export default memo(Sheet);
