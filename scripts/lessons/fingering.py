"""Suggest a finger for every note of one hand.

A beam search over comfortable spans, in the manner of Parncutt et al. (1997).
Printed fingers from the edition are kept. Everything else is a suggestion.
"""
from itertools import combinations

# Semitones between two fingers of the right hand, low finger first:
# least practical, least comfortable, least relaxed, most relaxed, most comfortable, most practical.
SPAN = {(1, 2): (-5, -3, 1, 5, 8, 10), (1, 3): (-4, -2, 3, 7, 10, 12), (1, 4): (-3, -1, 5, 9, 12, 14), (1, 5): (-1, 1, 7, 11, 13, 15),
        (2, 3): (1, 1, 1, 2, 3, 5), (2, 4): (1, 1, 3, 4, 5, 7), (2, 5): (2, 2, 5, 6, 8, 10), (3, 4): (1, 1, 1, 2, 2, 4), (3, 5): (1, 1, 3, 4, 5, 7), (4, 5): (1, 1, 1, 2, 3, 5)}
REST = {1: 0, 2: 2.2, 3: 4.2, 4: 5.8, 5: 7.8}
BLACK = {1, 3, 6, 8, 10}
W = dict(relaxed=.6, comfort=1.6, practical=4, impossible=9, thumb_black=1.4, five_black=.6, weak=.25, same=5.5, swap=2.2, back=1.6, shift=.22, cross=.3, cross_black=1.8, trio=.6, jump=6)

def black(p): return abs(p) % 12 in BLACK
def span(a, b, d, chord):
    """Discomfort of holding d semitones between fingers a < b."""
    lp, lc, lr, hr, hc, hp = SPAN[a, b]
    if chord: lp, lc, lr = max(lp, 1), max(lc, 1), max(lr, 1)
    c = 0
    if d < lr: c += W['relaxed'] * (lr - max(d, lc))
    if d > hr: c += W['relaxed'] * (min(d, hc) - hr)
    if d < lc: c += W['comfort'] * (lc - max(d, lp))
    if d > hc: c += W['comfort'] * (min(d, hp) - hc)
    if d < lp: c += W['impossible'] + W['practical'] * min(4, lp - d)
    if d > hp: c += W['practical'] * (d - hp)
    return c

def place(chord, left):
    """Every way to lay fingers on a chord, with the cost of its shape."""
    n = len(chord); out = []
    options = combinations(range(1, 6), n) if n <= 5 else [(1,) * (n - 4) + (2, 3, 4, 5)]
    for f in options:
        c = 0
        for i in range(n):
            if f[i] == 1 and black(chord[i]): c += W['thumb_black'] * (.5 if n > 1 else 1)
            if f[i] == 5 and black(chord[i]): c += W['five_black'] * (.4 if n > 1 else 1)
            if f[i] in (4, 5) and n == 1: c += W['weak']
            for j in range(i + 1, n):
                if f[i] != f[j]: c += span(f[i], f[j], chord[j] - chord[i], True) * (1 if j == i + 1 else .5)
        out.append((f, c))
    return out

def move(a, b, loose):
    """Cost of going from finger/key pairs a to pairs b."""
    c = 0; k = 0
    for q, g in a:
        for p, f in b:
            k += 1
            if p == q: c += 0 if f == g else W['swap'] * (.5 if loose < 1 else 1)
            elif f == g: c += W['same'] + .15 * min(abs(p - q), 12)
            else:
                d = p - q if g < f else q - p
                x = span(min(f, g), max(f, g), d, False)
                if d < 0 and 1 in (f, g):
                    thumb = p if f == 1 else q; other = q if f == 1 else p
                    x = W['cross'] * (1 + .25 * max(0, -d - 2)) + (W['cross_black'] if black(thumb) and not black(other) else 0) + (W['comfort'] * 2 if 5 in (f, g) else 0) + (0 if -d <= 4 else 2.5)
                c += min(x, W['jump'] + .1 * abs(p - q))
    c = c / k * (1.6 if k > 1 else 1)
    pa = sum(p - REST[f] for p, f in a) / len(a); pb = sum(p - REST[f] for p, f in b) / len(b)
    return c * loose + W['shift'] * min(14, abs(pa - pb)) * max(loose, .5)

def suggest(events, left=False, beam=160):
    """events: dicts with t, keys (new, sorted low to high), held [(key)], loose, printed {key: finger}."""
    sign = -1 if left else 1
    beams = [(0, ())]; back = []
    paths = [(0.0, None, {}, (), ())]  # cost, link, down, last, before
    for e in events:
        keys = sorted(sign * k for k in e['keys']); held = [sign * k for k in e['held']]
        shapes = place(keys, left); nxt = []
        for cost, link, down, last, before in paths:
            keep = {k: down[k] for k in held if k in down}
            for f, c in shapes:
                now = tuple(zip(keys, f)); x = cost + c
                for k, g in e['printed'].items():
                    if dict(now).get(sign * k) != g: x += 40
                clash = 0
                for p, a in now:
                    for q, b in keep.items():
                        if a == b: clash += 7
                        else: clash += min(12, span(min(a, b), max(a, b), p - q if b < a else q - p, True))
                x += clash
                if last:
                    x += move(last, now, e['loose'])
                    if before and len(now) == len(last) == len(before) == 1:
                        (p, a), (q, b), (r, g) = now[0], last[0], before[0]
                        if p == r and a != g: x += W['back'] * e['loose']
                        if p != r and a == g and p != q: x += .8 * e['loose']
                        if {a, b, g} == {3, 4, 5}: x += W['trio']
                nxt.append((x, (link, now), {**keep, **dict(now)}, now, last))
        nxt.sort(key=lambda n: n[0]); seen = {}; paths = []
        for n in nxt:
            key = (n[3], n[4], tuple(sorted(n[2].items())))
            if key in seen: continue
            seen[key] = 1; paths.append(n)
            if len(paths) >= beam: break
    link = paths[0][1]; out = []
    while link: out.append({sign * p: f for p, f in link[1]}); link = link[0]
    return out[::-1], paths[0][0]
