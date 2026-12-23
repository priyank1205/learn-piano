"""The notes this app already plays, used to check every engraved score."""
import json, base64, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from fractions import Fraction as F
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'song', '')
MAN = json.load(open(ROOT + 'editions/editions.json')); OWN = json.load(open(ROOT + 'course/scores.json'))
def rows(id):
    if id in OWN: return OWN[id], 192 if id == 'fur-elise' else 384
    st = MAN[id]['stage']
    for line in open(ROOT + 'editions/notes-%d.txt' % st):
        k, _, v = line.strip().partition(':')
        if 'mutopia-' + k == id: b = base64.b64decode(v); break
    i = 0
    def read():
        nonlocal i
        n, m = 0, 1
        while True:
            c = b[i]; i += 1; n += (c & 127) * m; m *= 128
            if c < 128: return n
    out = []
    for _ in range(MAN[id]['bars']):
        row, at = [], 0
        for _ in range(read()):
            at += read(); d = read(); p = b[i]; i += 1; row += [at, d, 128 - p if p >= 128 else p]
        out.append(row)
    return out, 384
def attacks(id, meter, beat):
    """Every struck key as (time in whole notes, midi)."""
    data, tick = rows(id); out = []
    for n, row in enumerate(data):
        for i in range(0, len(row), 3):
            out.append((F(n * meter) * beat + F(row[i], tick) * beat, abs(row[i + 2]), F(row[i + 1], tick) * beat, row[i + 2] < 0))
    return out
