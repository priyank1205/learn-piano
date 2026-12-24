"""Turn a LilyPond edition into notes with hands, voices, ties and fingers.

Run it on its own to compare the suggested fingers with the printed ones:
python3 -I scripts/lessons/engrave.py SOURCES mutopia-61 mutopia-776
"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from lily import *; from oracle import *; from fingering import suggest
from collections import defaultdict
FILES = {'fur-elise': 'fur_Elise_WoO59', 'prelude-in-c': 'wtk1-prelude1', 'gymnopedie': 'gymnopedie_1', 'prelude-in-e-minor': 'chp-28-04-a4'}
PIECES = {  # id: unfold, meter, beat (whole notes), pickup in the app's data
 'mutopia-1612': (0, 3, F(1, 4)), 'mutopia-2080': (0, 2, F(1, 4)), 'mutopia-227': (0, 3, F(1, 8)),
 'mutopia-98': (0, 4, F(1, 4)), 'gymnopedie': (1, 3, F(1, 4)), 'mutopia-230': (0, 2, F(1, 4)),
 'mutopia-232': (0, 4, F(1, 4)), 'mutopia-354': (0, 2, F(1, 4)), 'mutopia-2068': (0, 4, F(1, 4)),
 'fur-elise': (1, 3, F(1, 8)), 'mutopia-61': (0, 3, F(1, 4)), 'prelude-in-e-minor': (0, 4, F(1, 4)), 'mutopia-2081': (0, 2, F(1, 4)),
 'mutopia-776': (0, 4, F(1, 4)), 'mutopia-511': (0, 3, F(1, 4)), 'mutopia-2084': (0, 3, F(1, 8)),
 'mutopia-957': (0, 2, F(1, 4)), 'mutopia-1023': (0, 2, F(1, 4)), 'mutopia-2085': (0, 3, F(1, 4)),
 'prelude-in-c': (0, 4, F(1, 4)), 'mutopia-4': (0, 4, F(1, 4)), 'mutopia-1778': (0, 3, F(3, 8)), 'mutopia-1029': (0, 3, F(1, 4)),
}
def load(S, id):
    un, meter, beat = PIECES[id]
    pl = play(open(S + '/ly/' + FILES.get(id, id) + '.ly', errors='replace').read(), bool(un), 0 if id == 'prelude-in-e-minor' else None)
    real = attacks(id, meter, beat)
    pick = next((m[2] for m in pl.meta if m[1] == 'partial' and m[0] == 0), F(0))
    shift = pick if id in ('fur-elise', 'prelude-in-e-minor') else F(0)
    struck = {(round(float(t + shift) * 960), m) for t, m, *_ in real}
    # Upper staff first.
    byStaff = defaultdict(list)
    for n in pl.notes: byStaff[n['staff']].append(n['midi'])
    order = sorted(byStaff, key=lambda s: -sum(byStaff[s]) / len(byStaff[s])); assert len(order) == 2, order
    side = {order[0]: 0, order[1]: 1}
    for n in pl.notes: n['side'] = side[n['staff']]
    for r in pl.rests: r['side'] = side.get(r['staff'], 0)
    # A tied note continues. The app's own data settles any doubt.
    ends = {}
    for n in sorted((n for n in pl.notes if not n['grace']), key=lambda n: (n['t'], n['order'])):
        k = (n['midi'], n['t']); n['cont'] = k in ends or (round(float(n['t']) * 960), n["midi"]) not in struck
        if n['tie']: ends[(n['midi'], n['t'] + n['len'])] = 1
    if id == 'mutopia-1612':  # The second half starts with a pickup, not after a silent beat.
        for n in pl.notes + pl.rests:
            if n['t'] >= F(1, 4) + 12 * F(3, 4): n['t'] -= F(1, 4)
    if id == 'fur-elise':  # The top of the climb is off the keyboard, so bar 101 repeats bar 100.
        for n in pl.notes:
            if n['side'] == 0 and F(1, 8) + 100 * F(3, 8) <= n['t'] < F(1, 8) + 101 * F(3, 8): lift(n, -1); n['cont'] = False
    if id == 'mutopia-1778':  # The wave ends an octave lower, clear of the folded top note.
        for n in pl.notes:
            if n['t'] == 38 * F(9, 8) + F(17, 16) and n['midi'] == 85: lift(n, -1); n['cont'] = False
    for n in pl.notes:
        while n['midi'] < 36: lift(n, 1)
        while n['midi'] > 96: lift(n, -1)
    share(pl, id)
    return pl, pick, meter, beat, struck
def lift(n, by):
    base = n['name'].rstrip('-0123456789'); n['name'] = base + str(int(n['name'][len(base):]) + by); n['midi'] += 12 * by; n['moved'] = True
def share(pl, id):
    """Which hand takes each note. Usually its own staff, but not always."""
    ns = [n for n in pl.notes if not n['grace']]
    for n in pl.notes: n['hand'] = n['side']
    if id == 'gymnopedie':  # The left hand leaps from the bass note to the chord.
        half = [n for n in ns if n['side'] == 0 and n['t'] % F(3, 4) == F(1, 4) and n['len'] == F(1, 2)]
        for n in half:
            if sum(o['t'] == n['t'] for o in half) > 1: n['side'] = n['hand'] = 1; n['voice'] = 'chord'
    if id not in ('mutopia-98', 'mutopia-4'): return
    for _ in range(4):
        for n in ns:
            for h in (0, 1):
                now = [o for o in ns if o['hand'] == h and o['t'] <= n['t'] < o['t'] + o['len']]
                if not now or max(o['midi'] for o in now) - min(o['midi'] for o in now) <= 12: continue
                c = (max if h else min)(now, key=lambda o: o['midi'])
                near = [o['midi'] for o in ns if o['hand'] != h and o['t'] < c['t'] + c['len'] and o['t'] + o['len'] > c['t']]
                if all(abs(m - c['midi']) <= 12 for m in near): c['hand'] = 1 - h
def hand(pl, side, use=lambda n: True):
    """The struck chords of one hand, with what is still held."""
    ns = [n for n in pl.notes if n['hand'] == side and not n['grace']]
    at = defaultdict(list)
    for n in ns:
        if not n['cont']: at[n['t']].append(n)
    spans = [(n['midi'], n['t'], n['t'] + n['len']) for n in ns]
    out = []; prev = None
    for t in sorted(at):
        keys = sorted({n['midi'] for n in at[t]}); printed = {n['midi']: n['f'][0] for n in at[t] if n['f'] and use(n)}
        held = [m for m, a, b in spans if a < t < b and m not in keys]
        loose = 1
        if prev:
            gap = t - prev['end']
            if gap > F(1, 32): loose = .35
            elif prev['dot']: loose = .5
        e = dict(t=t, keys=keys, held=sorted(set(held)), printed=printed, loose=loose, notes=at[t], end=max(n['t'] + n['len'] for n in at[t]), dot=any('dot' in n['signs'] for n in at[t]))
        out.append(e); prev = e
    # A lone bass note before a chord well above it belongs to the little finger.
    if side == 1:
        for e, n in zip(out, out[1:]):
            if len(e['keys']) == 1 and len(n['keys']) > 1 and min(n['keys']) - e['keys'][0] >= 5 and not e['printed']: e['printed'][e['keys'][0]] = 5
    return out
if __name__ == '__main__':
    import time
    S = sys.argv[1]; tot = [0, 0, 0]
    for id in sys.argv[2:]:
        t0 = time.time(); pl, *_ = load(S, id); hit = near = n = 0
        for side in (0, 1):
            ev = hand(pl, side, lambda n: False); fs, _ = suggest(ev, bool(side), 60)
            for e, f in zip(ev, fs):
                for x in e['notes']:
                    if x['f']: n += 1; hit += f[x['midi']] == x['f'][0]; near += abs(f[x['midi']] - x['f'][0]) <= 1
        tot[0] += hit; tot[1] += near; tot[2] += n
        print(id, n, 'exact %.0f%%' % (100 * hit / max(1, n)), 'within one %.0f%%' % (100 * near / max(1, n)), '%.1fs' % (time.time() - t0))
    print('all', tot[2], 'exact %.0f%%' % (100 * tot[0] / tot[2]), 'within one %.0f%%' % (100 * tot[1] / tot[2]))
