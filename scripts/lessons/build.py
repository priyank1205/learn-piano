"""Write the engraved lesson scores: true spelling, voices, ties, slurs and fingers.

SOURCES is a folder with a "ly" folder inside it, holding the LilyPond files of
the public domain editions, named by catalogue ID (mutopia-61.ly). engrave.py
lists the few with other names. The files come from https://www.mutopiaproject.org.

  python3 -I scripts/lessons/build.py SOURCES src/lesson/scores

fingers.json holds the fingers corrected by hand. Every note is checked against
the full scores the app already plays. No third-party dependencies.
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from engrave import *
Q = 960
def ints(x): v = x * 4 * Q; return round(v)
FLAT = {-1: 'F'}
HAND = json.load(open(os.path.join(os.path.dirname(__file__), 'fingers.json')))
def fold(n):
    m = n['midi']
    if 36 <= m <= 96: return n['name'], m, n.get('moved', False)
    k = 0
    while m + 12 * k < 36: k += 1
    while m + 12 * k > 96: k -= 1
    raise ValueError(n)
def build(S, id, out):
    pl, pick, meter, beat, struck = load(S, id); L = meter * beat
    own = HAND.get(id, {})
    lead = L - pick if pick else F(0); base = 0 if pick else 1
    bar_of = lambda t: int((t + lead) // L)
    tick = lambda t: ints((t + lead) % L)
    sounding = [(n['midi'], n['side'], n['t'], n['t'] + n['len']) for n in pl.notes if not n['grace']]
    for n in pl.notes:
        if n['grace']: continue
        if n['cont'] and not any(m == n['midi'] and a < n['t'] <= b for m, s, a, b in sounding): n['cont'] = False
    # Fingers for the whole hand, printed ones first.
    fingers = {}; shown = set()
    for side in (0, 1):
        by = {}
        for e in hand(pl, side): by.setdefault(bar_of(e['t']) + base, []).append(e)
        shape = lambda b: [(tick(e['t']), e['keys']) for e in by.get(b, [])]
        for name, text in own.items():
            if name[0] != 'RL'[side]: continue
            want = shape(int(name[1:])); given = text.split()
            assert len(want) == len(given), (id, name, len(want), len(given))
            for b in by:
                if shape(b) != want: continue
                for e, g in zip(by[b], given):
                    assert len(g) == len(e['keys']), (id, name, g, e['keys'])
                    for m, d in zip(e['keys'], g):
                        for n in e['notes']:
                            if n['midi'] == m: n['f'] = [int(d)]
        ev = hand(pl, side); fs, _ = suggest(ev, bool(side)); last = None; lastbar = None
        for e, f in zip(ev, fs):
            b = bar_of(e['t']); key = tuple(sorted(f.items()))
            for m, g in f.items(): fingers[(side, e['t'], m)] = g
            pos = {}
            for n in e['notes']: pos[n['midi']] = (int(n['name'][-1]) * 7 + 'CDEFGAB'.index(n['name'][0]), f[n['midi']])
            sg = -1 if side else 1
            here = [d - sg * g for d, g in pos.values()]
            # Print a finger only where the hand moves, stretches or starts again.
            fresh = last is None or e['loose'] < .5 or any(h not in last for h in here) or bool(e['printed'])
            if fresh: shown.add((side, e['t']))
            last = here
    marks = {}; said = set()
    for n in pl.notes:
        if n['grace']: continue
        marks.setdefault((bar_of(n['t']), n['side'], n['voice'], n['t'], n['order']), []).append(n)
    graces = {}
    for n in pl.notes:
        if n['grace']: graces.setdefault((n['side'], n['voice'], n['t']), []).append(n)
    end = max(n['t'] + n['len'] for n in pl.notes if not n['grace'])
    count = bar_of(end - F(1, 512)) + 1; moved = set(); lines = []
    for b in range(count):
        items = []
        for side in (0, 1):
            here = [(k, v) for k, v in marks.items() if k[0] == b and k[1] == side]
            voices = {}
            for k, v in here: voices.setdefault(k[2], []).extend(v)
            def rank(v):
                ns = voices[v]; stems = [n['stem'] for n in ns if n['stem']]
                up = sum(stems) / len(stems) if stems else 0
                return (-up if len(voices) > 1 else 0, -sum(n['midi'] for n in ns) / len(ns))
            order = sorted(voices, key=rank)
            if len(order) > 2:  # keep the outer voices outside
                order = [order[0], order[-1]] + order[1:-1]
            lane = {v: i for i, v in enumerate(order)}
            abc = 'abcdef' if side == 0 else 'ABCDEF'
            for (_, _, v, t, _), ns in here:
                ns = sorted(ns, key=lambda n: n['midi']); seen = set(); names = []; fg = ''
                for n in ns:
                    nm, m, mv = fold(n)
                    if mv: moved.add(b + base)
                    if m in seen: continue
                    seen.add(m); names.append(('~' if n['cont'] else '') + nm)
                    if not n['cont'] and (side, t, n['midi']) not in said: fg += str(fingers.get((n['hand'], t, n['midi']), '')); said.add((side, t, n['midi']))
                n = ns[0]; r = ''
                if n['tup']: r = 'x%d.%d' % (n['tup'][1].numerator, n['tup'][1].denominator)
                signs = sorted(set().union(*[x['signs'] for x in ns])) + ([] if n['hand'] == side else ['LR'[side]])
                items.append((side, lane[v], tick(t), '%s%d/%d%s:%s%s%s' % (abc[lane[v]], tick(t), ints(n['d'] * n['scale']), r, '+'.join(names), ('^' if (n['hand'], t) in shown else '_') + fg if fg else '', '!' + ','.join(signs) if signs else '')))
                g = graces.pop((side, v, t), None)
                if not g:  # A small note whose own voice is silent belongs to whoever plays there.
                    lost = [k for k in graces if k[0] == side and k[2] == t and not any((b, side, k[1], t) == m[:4] for m in marks)]
                    g = graces.pop(lost[0]) if lost else None
                if g:
                    gs = {}
                    for x in g: gs.setdefault(x['order'], []).append(fold(x)[0])
                    items.append((side, lane[v], tick(t) - .5, '%sg%d:%s' % (abc[lane[v]], tick(t), '.'.join('+'.join(x) for _, x in sorted(gs.items())))))
            # Written rests belong to the voice that has them.
            done = set()
            for r in pl.rests:
                if r['side'] != side: continue
                a, z = r['t'], r['t'] + r['len']; s0 = b * L - lead
                a2, z2 = max(a, s0), min(z, s0 + L)
                if a2 >= z2 or (r['voice'] not in lane and lane): continue
                l = lane.get(r['voice'], 0)
                if (l, a2) in done: continue
                done.add((l, a2)); size = ints(z2 - a2) if r['len'] > L or not r['tup'] else ints(r['d'])
                ratio = 'x%d.%d' % (r['tup'][1].numerator, r['tup'][1].denominator) if r['tup'] else ''
                items.append((side, l, tick(a2), '%s%d/%d%s:' % (abc[l], tick(a2), size, ratio)))
            if not here and not done: items.append((side, 0, 0, '%s0/%d:' % (abc[0], ints(L))))
            # Close a short bar with a rest.
            stop = max([0] + [tick(n['t']) + ints(n['len']) for _, v in here for n in v] + [tick(max(r['t'], b * L - lead)) + ints(r['len']) for r in pl.rests if r['side'] == side and b * L - lead < r['t'] + r['len'] and r['t'] < (b + 1) * L - lead])
            if 0 < stop < ints(L) - 2: items.append((side, 0, stop, '%s%d/%d:' % (abc[0], stop, ints(L) - stop)))
            # A pickup bar is filled out so every bar counts the same.
            if b == 0 and lead: items.append((side, 0, -1, '%s0/%d:' % (abc[0], ints(lead)))) if (here or done) else None
        lines.append(' '.join(x[3] for x in sorted(items, key=lambda x: x[:3])))
    keys = []; clefs = []
    for m in sorted((m for m in pl.meta if m[1] == 'key'), key=lambda m: m[0]):
        k = [bar_of(m[0]) + base, m[2], m[3]]
        if not keys or keys[-1][1:] != k[1:]: 
            if keys and keys[-1][0] == k[0]: keys[-1] = k
            else: keys.append(k)
    time = next((list(m[2:]) for m in pl.meta if m[1] == 'time'), [4, 4])
    # Use the clef that is in force for most of the notes in a bar.
    sides = {n['staff']: n['side'] for n in pl.notes}; cur = ['treble', 'bass']
    track = {0: [], 1: []}
    for t, st, c in sorted(pl.clefs, key=lambda c: c[0]):
        if st in sides: track[sides[st]].append((t, 'bass' if c.startswith('bass') or c == 'F' else 'treble'))
    for b in range(count):
        for side in (0, 1):
            votes = {}
            for n in pl.notes:
                if n['side'] == side and bar_of(n['t']) == b and not n['grace']:
                    c = [x for t, x in track[side] if t <= n['t']]; c = c[-1] if c else ('bass' if side else 'treble'); votes[c] = votes.get(c, 0) + 1
            if votes:
                c = max(votes, key=votes.get)
                if c != cur[side]: clefs.append([b + base, side, c]); cur[side] = c
    # An edition without a key signature doesn't say which key it is in.
    keys = keys or [[base, *{'mutopia-1612': ('A', 'minor')}.get(id, ('C', 'major'))]]
    head = dict(time=time, meter=meter, unit=int(beat * 16), first=base, bars=count, keys=keys, clefs=clefs, moved=sorted(moved))
    open(out + '/' + id + '.txt', 'w').write(json.dumps(head, separators=(',', ':')) + '\n' + '\n'.join(lines) + '\n')
    return head, sum(len(l) for l in lines)
if __name__ == '__main__':
    S, out = sys.argv[1:3]; ids = sys.argv[3:] or list(PIECES)
    os.makedirs(out, exist_ok=True)
    from multiprocessing import Pool
    with Pool(6) as p:
        for id, (h, n) in zip(ids, p.starmap(build, [(S, i, out) for i in ids])): print(id, n, h)
