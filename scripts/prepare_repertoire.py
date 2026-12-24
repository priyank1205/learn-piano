"""Build local practice editions from the selected Mutopia Public Domain MIDI files.

Run with original MIDI files named by Mutopia ID (e.g. 914 or 914.mid). Source URLs
are https://www.mutopiaproject.org/ftp/{source}.mid in editions.json.
The runtime never contacts the archive. No third-party dependencies.
"""

import base64
import json
import sys
from collections import defaultdict
from pathlib import Path
from statistics import mean

DEST = Path(__file__).resolve().parents[1] / "src/song/editions"

# Wrong notes in a MIDI file, checked against the engraved source on the same
# page. {id: {(bar, tick, wrong pitch): right pitch}}, lower staff negative.
FIXES = {
    # Clair de lune. The bass climbs A flat, A, B flat, C, D flat.
    1778: {(22, 0, -32): -36, (22, 0, -44): -48},
}


def correct(bars, fixes):
    for (bar, at, wrong), right in fixes.items():
        row = bars[bar - 1]
        i = next(i for i, note in enumerate(row) if (note[0], note[2]) == (at, wrong))
        row[i] = (at, row[i][1], right)


def midi(data):
    # Standard MIDI files exported by LilyPond. Only track timing, meter
    # and note boundaries are used. A zero-velocity note-on is a release.
    assert data[:4] == b"MThd"
    ppq = int.from_bytes(data[12:14], "big")
    pos = 14

    def number(size=1):
        nonlocal pos
        pos += size
        return int.from_bytes(data[pos-size:pos], "big")

    def variable():
        value = 0
        for _ in range(4):
            byte = number()
            value = 128 * value + (byte & 127)
            if byte < 128:
                return value
        raise ValueError("Invalid delta")

    meters, tempos, tracks = set(), [], []
    while pos < len(data):
        assert data[pos:pos+4] == b"MTrk"
        pos += 4
        end = number(4) + pos
        tick, status = 0, 0
        notes, held = [], {}
        while pos < end:
            tick += variable()
            if data[pos] >= 128:
                status = number()
            if status == 255:
                meta, size = number(), variable()
                if meta == 88:
                    meters.add((data[pos], 2**data[pos+1]))
                if meta == 81:
                    tempos.append(60_000_000 / int.from_bytes(data[pos:pos+3], "big"))
                pos += size
            elif status in (240, 247):
                size = variable()
                pos += size
            else:
                event, pitch = status >> 4, number()
                if event in (12, 13):
                    continue
                velocity = number()
                key = (status & 15, pitch)
                if event == 9 and velocity:
                    held[key] = tick
                elif event in (8, 9) and key in held:
                    start = held.pop(key)
                    if tick > start:
                        notes.append((start, pitch, tick - start))
        if notes:
            tracks.append(sorted(notes))
    assert len(tracks) == 2 and len(meters) == 1
    tracks.sort(key=lambda staff: -mean(p for _, p, _ in staff))
    top, bottom = meters.pop()
    unit = ppq * 4 / bottom
    # Standardise compound meters to dotted beats.
    meter = top
    if top in (6, 9, 12):
        unit *= 3
        meter //= 3
    if (top, bottom) == (2, 2):
        unit, meter = ppq, 4
    assert meter in (2, 3, 4)
    bpm = round((tempos or [76])[0] * ppq / unit)
    return tracks, unit, meter, max(48, min(168, bpm))


def score(data):
    tracks, unit, meter, tempo = midi(data)
    # Regular practice bars begin at the MIDI origin. Deduplicate unisons
    # and shorten overlapping copies of the same key before the next strike.
    grid = defaultdict(dict)
    for hand, staff in zip((1, -1), tracks):
        for tick, pitch, length in staff:
            assert 21 <= pitch <= 108
            at = round(tick * 384 / unit)
            grid[at].setdefault(pitch, [hand*pitch, max(1, round(length*384/unit))])
    following = {}
    for at in sorted(grid, reverse=True):
        for pitch, note in grid[at].items():
            if pitch in following:
                note[1] = min(note[1], following[pitch]-at)
            following[pitch] = at
    width = 384 * meter
    bars = [[] for _ in range(1 + max(grid)//width)]
    for at in sorted(grid):
        for pitch, duration in grid[at].values():
            bars[at//width].append((at % width, duration, pitch))
    assert all(bars) and len(bars) >= 8
    return meter, tempo, bars


def pack(bars):
    # Delta time and duration use base-128 varints. High bit = lower staff
    # on the pitch byte. Max one decode per opened score in the browser.
    body = bytearray()

    def put(n):
        while n >= 128:
            body.append((n & 127) | 128)
            n >>= 7
        body.append(n)

    for bar in bars:
        put(len(bar))
        prev = 0
        for at, duration, pitch in bar:
            put(at - prev)
            put(duration)
            body.append(abs(pitch) | (128 if pitch < 0 else 0))
            prev = at
    return base64.b64encode(body).decode()


def reduce_theme(bars, meter):
    # A separate study. Sample one melodic attack per beat, sustaining
    # through empty beats, over a single bass note from each practice bar.
    theme = []
    for bar in bars[:8]:
        low = next((abs(p) for _, _, p in bar if p < 0), min(abs(p) for _, _, p in bar))
        line = []
        for beat in range(meter):
            events = [(at, p) for at, _, p in bar if at//384 == beat and p > 0]
            if events:
                # Preserve the upper voice at each attack. When a run spans
                # octaves, avoid reducing it to one repeated key.
                attacks = {}
                for at, p in events:
                    attacks[at] = max(p, attacks.get(at, 0))
                notes = list(attacks.values())
                first = notes[0]
                if line and line[-1] and first % 12 == line[-1] % 12:
                    recent = {p % 12 for p in line[-2:] if p}
                    other = [p for p in notes if p % 12 != first % 12]
                    first = next((p for p in other if p % 12 not in recent), (other or notes)[0])
                line.append(first)
            elif line:
                line.append(0)
            else:
                line.append(max(abs(p) for at, _, p in bar if at == bar[0][0]))
        theme.append([low, *line])
    return theme


def density(bars):
    # Two characters per bar store the number of attacks in each part.
    # The daily coach can choose a short line without loading the score.
    alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_"
    return "".join(alphabet[min(63, len({at for at, _, p in bar if sign*p > 0}))]
                   for bar in bars for sign in (1, -1))


def build(directory, records):
    packed = defaultdict(list)
    for record in records:
        path = directory / str(record["id"])
        meter, tempo, bars = score((path if path.exists() else path.with_suffix(".mid")).read_bytes())
        correct(bars, FIXES.get(record["id"], {}))
        record.update(meter=meter, tempo=tempo, bars=len(bars), theme=reduce_theme(bars,meter), density=density(bars))
        packed[record["stage"]].append(str(record["id"]) + ":" + pack(bars))
    lines = ['"mutopia-%s":' % r["id"] + json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in records]
    (DEST / 'editions.json').write_text('{\n' + ',\n'.join(lines) + '\n}\n')
    for stage, data in packed.items():
        (DEST / f'notes-{stage}.txt').write_text('\n'.join(data) + '\n')


if __name__ == "__main__":
    build(Path(sys.argv[1]), json.loads((DEST / 'editions.json').read_text()).values())
