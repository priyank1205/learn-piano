"""Read the subset of LilyPond used by the public domain editions we teach from."""
import re, copy
from fractions import Fraction as F

TOKEN = re.compile(r'''\s+|(?P<str>"(?:\\.|[^"\\])*")|(?P<vsep>\\\\)|(?P<cmd>\\[A-Za-z]+)|(?P<esc>\\[()<>!\[\]=])|(?P<sim><<|>>)|(?P<num>\d+)|(?P<word>[A-Za-zäöü]+(?:-[A-Za-z]+)*)|(?P<sym>[^\s])''', re.X)

def strip(text):
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    # A percent sign inside a string is not a comment.
    keep = r'"(?:\\\\.|[^"\\\\])*"'
    return re.sub(r'(?s)(%s)|%%\{.*?%%\}|%%[^\n]*' % keep.replace('\\\\', '\\'), lambda m: m.group(1) or '', text)

def scheme(s, i):
    """Return the end of a scheme expression starting after # or $."""
    n = len(s)
    if s[i] in "'`,": i += 1
    if s.startswith('##', i - 1) and False: pass
    if s[i] == '#': return i + 2
    if s[i] == '{': return s.index('#}', i) + 2
    if s[i] == '"': return s.index('"', i + 1) + 1
    if s[i] == '(':
        d = 0
        while True:
            c = s[i]
            if c == '"':
                i = s.index('"', i + 1)
            elif c == '(': d += 1
            elif c == ')':
                d -= 1
                if not d: return i + 1
            elif s.startswith('#{', i): i = s.index('#}', i) + 1
            i += 1
    while i < n and not s[i].isspace() and s[i] not in '(){}<>"\\': i += 1
    return i

def lex(s):
    out, i = [], 0
    while i < len(s):
        if s[i] in '#$':
            j = scheme(s, i + 1); out.append(('scm', s[i:j])); i = j; continue
        m = TOKEN.match(s, i)
        k = m.lastgroup
        if k: out.append((k, m.group()))
        i = m.end()
    return out

STEP = dict(c=0, d=1, e=2, f=3, g=4, a=5, b=6)
SEMI = [0, 2, 4, 5, 7, 9, 11]
def nederlands(w):
    m = re.fullmatch(r'([a-g])((?:is|es)*|s)', w)
    if w in ('as', 'es', 'ases', 'eses', 'aes', 'ees'):
        return dict(**{'as': (5, -1), 'es': (2, -1), 'ases': (5, -2), 'eses': (2, -2), 'aes': (5, -1), 'ees': (2, -1)})[w]
    if not m or m.group(2) == 's': return None
    return STEP[m.group(1)], m.group(2).count('is') - m.group(2).count('es')
def english(w):
    m = re.fullmatch(r'([a-g])(ss|s|x|ff|f|sharp|flat|n)?', w)
    return m and (STEP[m.group(1)], {None: 0, 's': 1, 'ss': 2, 'x': 2, 'f': -1, 'ff': -2, 'sharp': 1, 'flat': -1, 'n': 0}[m.group(2)])

def deutsch(w):
    if w in ('b', 'bb', 'heses'): return 6, -1 if w == 'b' else -2
    return nederlands('b' + w[1:]) if w[0] == 'h' else nederlands(w)

class P(list):  # pitch: [step, alter, octave]
    pass
def midi(p): return 12 * (p[2] + 1) + SEMI[p[0]] + p[1]
def name(p): return 'CDEFGAB'[p[0]] + ('#' * p[1] if p[1] > 0 else 'b' * -p[1]) + str(p[2])

SKIP_BLOCK = {'header', 'layout', 'midi', 'paper'}
class Parser:
    def __init__(self, text):
        text = strip(text)
        self.pitch = english if re.search(r'english(\.ly)?"', text) else deutsch if 'deutsch' in text else nederlands
        self.t = lex(text); self.i = 0; self.vars = {}; self.scores = []; self.dur = (F(1, 4), F(1)); self.last = None
        self.unknown = set(); self.unfold = []
        self.top()
    def peek(self, k=0): return self.t[self.i + k] if self.i + k < len(self.t) else ('eof', '')
    def next(self): x = self.peek(); self.i += 1; return x
    def eat(self, v):
        if self.peek()[1] == v: self.i += 1; return True
    def block(self):
        while self.peek()[1] != '{': self.i += 1
        d = 0
        while True:
            v = self.next()[1]
            if v == '{': d += 1
            if v == '}':
                d -= 1
                if not d: return
    def top(self):
        while self.peek()[0] != 'eof':
            k, v = self.peek()
            if k == 'cmd' and v[1:] in SKIP_BLOCK: self.i += 1; self.block()
            elif k == 'cmd' and v in ('\\score',):
                self.i += 1; self.score()
            elif k == 'cmd' and v in ('\\book', '\\bookpart'):
                self.i += 2
            elif k in ('word', 'str') and self.peek(1)[1] == '=':
                self.i += 2; key = v.strip('"')
                x, w = self.peek()
                if x == 'cmd' and w[1:] in SKIP_BLOCK: self.i += 1; self.block()
                elif x in ('str', 'num'): self.i += 1; self.vars[key] = ('seq', [])
                elif x == 'scm': self.i += 1; self.vars[key] = ('seq', [])
                elif w == '\\markup': self.i += 1; self.markup(); self.vars[key] = ('seq', [])
                else: self.vars[key] = self.music() or ('seq', [])
            elif v == '\\parallelMusic': self.i += 1; self.parallel()
            elif w_music(k, v): self.music()
            else: self.i += 1
    def parallel(self):
        names = re.findall(r'[A-Za-z]+', self.next()[1]); assert self.eat('{')
        parts = [[] for _ in names]; i = 0
        while not self.eat('}'):
            if self.peek()[1] == '|': self.i += 1; i = (i + 1) % len(names); continue
            m = self.music()
            if m: parts[i].append(m)
        for n, p in zip(names, parts): self.vars[n] = ('seq', p)
    def score(self):
        assert self.eat('{'); body = []
        has_midi = False
        while not self.eat('}'):
            k, v = self.peek()
            if k == 'cmd' and v[1:] in SKIP_BLOCK:
                has_midi |= v == '\\midi'; self.i += 1; self.block()
            else:
                m = self.music()
                if m: body.append(m)
                elif self.i < len(self.t) and self.peek()[1] != '}': pass
        self.scores.append((has_midi, ('seq', body)))
    def markup(self):
        # A markup is a block, a string, a word, or commands with arguments.
        while True:
            k, v = self.peek()
            if v == '{': self.block(); return
            if k == 'str' or k == 'word' or k == 'num': self.i += 1; return
            if k == 'cmd':
                self.i += 1
                while self.peek()[0] == 'scm': self.i += 1
                if v in ('\\musicglyph', '\\char', '\\null', '\\sharp', '\\flat', '\\natural', '\\draw-line'): return
                continue
            if k == 'scm': self.i += 1; continue
            self.i += 1; return
    def value(self):
        k, v = self.next()
        if v == '\\markup': self.markup()
        elif v == '-' or v == '+': self.next()
        elif k == 'num':
            if self.peek()[1] in '/.' and self.peek(1)[0] == 'num': self.i += 2
    def duration(self):
        if self.peek()[0] == 'num' or self.peek()[1] in ('\\longa', '\\breve'):
            k, v = self.next()
            base = F(2) if v == '\\breve' else F(4) if v == '\\longa' else F(1, int(v))
            d = base
            while self.eat('.'): base /= 2; d += base
            self.dur = (d, F(1))
            self.scale()
        elif self.peek()[1] == '*': self.scale()
        return self.dur
    def scale(self):
        mult = F(1)
        while self.peek()[1] == '*' and self.peek(1)[0] == 'num':
            self.i += 1; n = int(self.next()[1])
            if self.peek()[1] == '/' and self.peek(1)[0] == 'num': self.i += 1; mult *= F(n, int(self.next()[1]))
            else: mult *= n
        self.dur = (self.dur[0], mult)
    def octave(self):
        o = 0
        while self.peek()[1] in ("'", ','): o += 1 if self.next()[1] == "'" else -1
        while self.peek()[1] in ('!', '?'): self.i += 1
        return o
    def post(self, ev):
        """Articulations, fingers, ties and slurs after a note."""
        while True:
            k, v = self.peek()
            if v in '-^_' and k == 'sym':
                a, b = self.peek(1)
                if a == 'num':
                    self.i += 2
                    if ev is not None and len(b) == 1 and b in '12345': ev.setdefault('f', []).append(int(b))
                elif b == '\\markup': self.i += 2; self.markup()
                elif b == '\\tweak': self.i += 2; self.tweak(); 
                elif b == '.' and ev is not None: self.i += 2; ev.setdefault('s', set()).add('dot')
                elif b in ('(', ')'): self.i += 1
                elif a == 'cmd' and b[1:] in SIGNS: self.i += 1
                elif a in ('str', 'cmd', 'scm', 'esc'):
                    self.i += 2
                    if b == '\\finger': self.markup()
                elif b == '~': self.i += 2; ev is not None and ev.__setitem__('tie', True)
                else: self.i += 2
            elif v == '~': self.i += 1; ev is not None and ev.__setitem__('tie', True)
            elif v in ('(', ')', '[', ']') or k == 'esc':
                self.i += 1
                if v in ('(', ')') and ev is not None: ev.setdefault('s', set()).add(v)
            elif v == ':': self.i += 1; self.peek()[0] == 'num' and self.next()
            elif k == 'cmd' and v[1:] in POST: 
                self.i += 1
                if v[1:] in SIGNS and ev is not None: ev.setdefault('s', set()).add(SIGNS[v[1:]])
                if v == '\\finger': self.markup()
            else: return
    def tweak(self):
        self.next()
        if self.peek()[0] in ('scm',) : self.next()
    def note(self):
        k, v = self.next(); p = self.pitch(v)
        ev = dict(p=P([p[0], p[1], self.octave()]))
        return ev
    def words(self, stop='='):
        while self.next()[1] != stop: pass
    def seq(self, end):
        out = []
        while not self.eat(end):
            if self.peek()[0] == 'eof': raise SyntaxError('open ' + end)
            m = self.music()
            if m: out.append(m)
        return out
    def music(self):
        k, v = self.peek()
        if v == '{': self.i += 1; return ('seq', self.seq('}'))
        if v == '<<':
            self.i += 1; parts, cur, voices = [], [], False
            while not self.eat('>>'):
                if self.peek()[0] == 'vsep': self.i += 1; voices = True; parts.append(cur); cur = []; continue
                m = self.music()
                if m: cur.append(m)
            if voices: parts.append(cur); return ('voices', [('sim', p) if len(p) > 1 else (p[0] if p else ('seq', [])) for p in parts])
            return ('sim', cur)
        if v == '<':
            self.i += 1; notes = []; tw = None
            while not self.eat('>'):
                a, b = self.peek()
                if a == 'word' and self.pitch(b): ev = self.note(); notes.append(ev); self.post(ev)
                elif b == '\\tweak': self.i += 1; self.tweak()
                else: self.i += 1
            d = self.duration(); ev = {}; self.post(ev)
            self.last = notes
            return ('chord', notes, d, ev)
        if k == 'word':
            if self.pitch(v):
                ev = self.note(); d = self.duration()
                if self.peek()[1] == '\\rest': self.i += 1; self.post(None); return ('rest', d, 'r', ev['p'])
                self.post(ev)
                return ('chord', [ev], d, {k: ev[k] for k in ('tie', 's') if k in ev})
            if v in 'rRs' and len(v) == 1:
                self.i += 1; self.octave(); d = self.duration(); self.post(None)
                return ('rest' if v != 's' else 'skip', d, v)
            if v == 'q': self.i += 1; d = self.duration(); ev = {}; self.post(ev); return ('chord', copy.deepcopy(self.last), d, ev, 'q')
            self.i += 1; self.unknown.add(v); return None
        if k == 'cmd': self.i += 1; return self.command(v[1:])
        self.i += 1; return None
    def command(self, c):
        if c in ('relative',):
            p = None
            if self.peek()[0] == 'word' and self.pitch(self.peek()[1]): p = self.note()['p']; p = P([p[0], p[1], p[2] + 3])
            return ('rel', p, self.music())
        if c == 'fixed': self.note(); return self.music()
        if c == 'transpose':
            a = self.note()['p']; b = self.note()['p']; return ('trans', a, b, self.music())
        if c == 'repeat':
            kind = self.next()[1].strip('"'); n = int(self.next()[1]); body = self.music(); alts = []
            if self.peek()[1] == '\\alternative': 
                self.i += 1; m = self.music(); alts = m[1]
            return ('repeat', kind, n, body, alts)
        if c in ('times', 'tuplet'):
            a = int(self.next()[1]); self.eat('/'); b = int(self.next()[1])
            f = F(a, b) if c == 'times' else F(b, a)
            if c == 'tuplet' and self.peek()[0] == 'num': d = self.dur; self.duration(); self.dur = d
            return ('tup', f, self.music())
        if c in ('grace', 'appoggiatura', 'acciaccatura', 'slashedGrace'):
            return ('grace', self.music())
        if c == 'afterGrace':
            if self.peek()[0] == 'num': self.next(); self.eat('/'); self.next()
            m = self.music(); g = self.music(); return ('after', m, g)
        if c in ('new', 'context'):
            kind = self.next()[1]; nm = None
            if self.eat('='): nm = self.next()[1].strip('"')
            if self.peek()[1] == '\\with': self.i += 1; self.block()
            return ('ctx', kind, nm, self.music(), c)
        if c == 'change': self.next(); self.eat('='); return ('change', self.next()[1].strip('"'))
        if c == 'partial': d = self.dur; self.duration(); x = self.dur; self.dur = d; return ('partial', x[0] * x[1])
        if c == 'time':
            while self.peek()[0] == 'scm': self.i += 1
            a = int(self.next()[1]); self.eat('/'); return ('time', a, int(self.next()[1]))
        if c == 'key':
            p = self.note()['p']; return ('key', name(P([p[0], p[1], 4]))[:-1], self.next()[1][1:])
        if c == 'skip': d = self.dur; self.duration(); x = self.dur; self.dur = d; return ('skip', x, 's')
        if c == 'overrideProperty' and self.peek()[0] == 'scm':
            while self.peek()[0] == 'scm': self.i += 1
            return None
        if c in ('set', 'override', 'overrideProperty'):
            self.words(); self.value(); return None
        if c == 'revert': 
            self.next()
            while self.peek()[1] == '.': self.i += 2
            while self.peek()[0] == 'scm': self.i += 1
            return None
        if c == 'unset':
            self.next()
            while self.peek()[1] == '.': self.i += 2
            return None
        if c == 'tweak': self.tweak(); return None
        if c == 'clef': return ('clef', self.next()[1].strip('"'))
        if c in ('bar', 'language', 'include', 'version', 'sectionLabel'): self.next(); return None
        if c in ('mark', 'textMark'):
            k, v = self.peek()
            if v == '\\markup': self.i += 1; self.markup()
            else: self.i += 1
            return None
        if c == 'markup': self.markup(); return None
        if c == 'tempo':
            if self.peek()[1] == '\\markup': self.i += 1; self.markup()
            elif self.peek()[0] == 'str': self.i += 1
            if self.peek()[0] == 'num' :
                self.i += 1
                while self.eat('.'): pass
                if self.eat('='):
                    self.i += 1
                    if self.peek()[1] == '-' : self.i += 2
            return None
        if c in ('ottava', 'magnifyMusic', 'scaleDurations', 'shape', 'offset', 'applyOutput', 'applyContext'):
            while self.peek()[0] in ('scm', 'num'): self.i += 1
            return None
        if c in ('applyMusic',): 
            s = self.next()[1]
            if 'unfold' in s: self.unfold.append(1)
            return self.music()
        if c == 'unfoldRepeats': self.unfold.append(1); return self.music()
        if c in ('voiceOne', 'voiceThree', 'stemUp'): return ('stem', 1)
        if c in ('voiceTwo', 'voiceFour', 'stemDown'): return ('stem', -1)
        if c in ('oneVoice', 'stemNeutral', 'stemBoth'): return ('stem', 0)
        if c == 'with': self.block(); return None
        if c in self.vars: return copy.deepcopy(self.vars[c])
        if c in MUSICFN: return self.music()
        self.unknown.add('\\' + c); return None

SIGNS = dict(trill='tr', startTrillSpan='tr', prall='prall', mordent='mord', turn='turn', fermata='ferm', staccato='dot')
MUSICFN = {'parenthesize', 'once', 'keepWithTag', 'removeWithTag', 'autoBeamOff_'}
POST = {'trill', 'fermata', 'prall', 'mordent', 'turn', 'staccato', 'accent', 'tenuto', 'marcato', 'staccatissimo', 'portato', 'p', 'pp', 'ppp', 'pppp', 'f', 'ff', 'fff', 'mf', 'mp', 'sf', 'sfz', 'fz', 'fp', 'rfz', 'sfp', 'cr', 'decr', 'startTrillSpan', 'stopTrillSpan', 'sustainOn', 'sustainOff', 'sustainDown', 'sustainUp', 'arpeggio', 'startTextSpan', 'stopTextSpan', 'espressivo', 'upbow', 'downbow', 'reverseturn', 'prallprall', 'cresc', 'dim', 'decresc', 'finger', 'laissezVibrer', 'glissando', 'noBeam', 'segno', 'coda', 'unaCorda', 'treCorde', 'sostenutoOn', 'sostenutoOff', 'pralltriller', 'shortfermata', 'longfermata', 'endcr', 'enddecr', 'rtoe', 'open', 'stopped', 'downmordent', 'upmordent', 'prallmordent', 'endcresc','startGroup','stopGroup','startGraceMusic'}
def w_music(k, v): return v in ('{', '<<', '<') or k == 'cmd' and v in ('\\relative', '\\new', '\\context', '\\transpose')

def relative(node, last):
    """Resolve octaves in place. `last` is None outside \\relative."""
    k = node[0]
    if k == 'chord':
        if last is None:
            for n in node[1]:
                if not n.get('abs'): n['p'][2] += 3; n['abs'] = True
            return None
        first = None; ref = last
        if len(node) > 4:   # q repeats sounding pitches
            return last
        for n in node[1]:
            p = n['p']
            d = (p[0] - ref[0]) % 7
            step = d if d <= 3 else d - 7
            pos = ref[2] * 7 + ref[0] + step
            p[2] = pos // 7 + p[2]; n['abs'] = True
            ref = p; first = first or p
        return first or last
    if k == 'rest':
        if last is None or len(node) < 4: return last
        return relative(('chord', [dict(p=node[3])], 0, {}), last)
    if k == 'rel':
        start = node[1]
        if start is None: start = P([0, 0, 4])  # \relative { } starts from middle C (f in 2.18+)
        relative(node[2], start) if node[2] else None
        return last
    if k in ('seq', 'sim', 'voices'):
        for m in node[1]: last = relative(m, last)
        return last
    if k == 'trans': relative(node[3], None if last is None else last); return last
    if k == 'repeat':
        last = relative(node[3], last)
        for a in node[4]: last = relative(a, last)
        return last
    if k == 'tup': return relative(node[2], last)
    if k == 'grace': return relative(node[1], last)
    if k == 'after': return relative(node[2], relative(node[1], last))
    if k == 'ctx': return relative(node[3], last) if node[3] else last
    return last

class Player:
    """Walk a score and list every written note with its time in whole notes."""
    def __init__(self, unfold=False):
        self.notes = []; self.rests = []; self.meta = []; self.clefs = []; self.unfold = unfold; self.staffs = {}; self.n = 0; self.order = 0
    def go(self, m, t, c):
        k = m[0]
        if k == 'seq':
            for x in m[1]: t = self.go(x, t, c)
            return t
        if k == 'rel': return self.go(m[2], t, c) if m[2] else t
        if k == 'trans':
            a, b = m[1], m[2]; prev = c.get('tr')
            c['tr'] = (b[2] * 7 + b[0] - a[2] * 7 - a[0], midi(b) - midi(a)); t = self.go(m[3], t, c); c['tr'] = prev; return t
        if k == 'sim':
            end = t
            for x in m[1]:
                d = dict(c); end = max(end, self.go(x, t, d))
            return end
        if k == 'voices':
            end = t
            for i, x in enumerate(m[1]):
                d = dict(c, stem=-1 if i % 2 else 1, voice=(c['voice'], str(t), i)); end = max(end, self.go(x, t, d))
            return end
        if k == 'ctx':
            d = c
            if m[1] == 'Staff' and m[2] is None and m[4] == 'context' and c['staff'] != 'main': return self.go(m[3], t, c) if m[3] else t
            if m[1] in ('Staff', 'RhythmicStaff'):
                nm = m[2]
                if nm is None: self.n += 1; nm = '#%d' % self.n
                d = c if False else dict(c, staff=nm, voice=nm)
                self.staffs.setdefault(nm, len(self.staffs))
            elif m[1] == 'Voice':
                self.n += 1; d = dict(c, voice=(c['staff'], m[2] or self.n))
            elif m[1] in ('Dynamics', 'Lyrics'): return t
            return self.go(m[3], t, d) if m[3] else t
        if k == 'change': c['staff'] = m[1]; self.staffs.setdefault(m[1], len(self.staffs)); return t
        if k == 'clef': self.clefs.append((t, c['staff'], m[1])); return t
        if k == 'stem': c['stem'] = m[1] or None; return t
        if k == 'tup':
            f = c.get('f', F(1)); c['f'] = f * m[1]; self.order += 1; prev = c.get('tup'); c['tup'] = (self.order, m[1]); t = self.go(m[2], t, c); c['f'] = f; c['tup'] = prev; return t
        if k == 'repeat':
            kind, n, body, alts = m[1:]
            if kind in ('unfold', 'tremolo', 'percent') or self.unfold:
                for i in range(n):
                    t = self.go(copy.deepcopy(body), t, c)
                    if alts: t = self.go(alts[max(0, i - (n - len(alts)))] if i >= n - len(alts) else alts[0], t, c)
                return t
            t = self.go(body, t, c)
            for a in alts: t = self.go(a, t, c)
            return t
        if k == 'grace':
            g = c.get('grace'); c['grace'] = True; self.go(m[1], t, c); c['grace'] = g; return t
        if k == 'after': e = self.go(m[1], t, c); self.go(('grace', m[2]), e, c); return e
        if k in ('time', 'partial', 'key'): self.meta.append((t, k) + tuple(m[1:])); return t
        if k == 'chord':
            d, x = m[2]; real = d * x * c.get('f', F(1)); self.order += 1
            tr = c.get('tr')
            for n in m[1]:
                p = n['p']
                if tr:
                    pos = p[2] * 7 + p[0] + tr[0]; q = P([pos % 7, 0, pos // 7]); q[1] = midi(p) + tr[1] - midi(q); p = q
                self.notes.append(dict(t=t, d=d, len=real, name=name(p), midi=midi(p), f=n.get('f', [])[:1] or (m[3].get('f', []) if len(m[1]) == 1 else []), chordf=m[3].get('f', []),
                    tie=bool(m[3].get('tie') or n.get('tie')), staff=c['staff'], voice=c['voice'], stem=c.get('stem'), grace=bool(c.get('grace')), order=self.order, tup=c.get('tup'), scale=x, signs=m[3].get('s', set()) | n.get('s', set())))
            return t if c.get('grace') else t + real
        if k in ('rest', 'skip'):
            d, x = m[1]; real = d * x * c.get('f', F(1))
            if c.get('grace'): return t
            if k == 'rest': self.rests.append(dict(t=t, d=d, len=real, staff=c['staff'], voice=c['voice'], stem=c.get('stem'), tup=c.get('tup'), whole=m[2] == 'R'))
            return t + real
        raise ValueError(k)

def play(text, unfold=False, which=None):
    p = Parser(text)
    scores = p.scores or [(True, p.vars[k]) for k in p.vars if k in ('music',)]
    picked = which if which is not None else max(range(len(scores)), key=lambda i: scores[i][0])
    tree = copy.deepcopy(scores[picked][1]); relative(tree, None)
    pl = Player(unfold); pl.end = pl.go(tree, F(0), dict(staff='main', voice='main', stem=None))
    pl.unknown = p.unknown; pl.asked = bool(p.unfold)
    return pl
