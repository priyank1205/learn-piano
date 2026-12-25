import { criteria, type Shared } from './review.ts';

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  );
const date = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * One self-contained page. It makes no requests and holds only the takes that
 * were ticked. The teacher listens, fills in the form and sends a code back.
 */
interface BlindReview {
  score: readonly string[];
  pair: string;
  listenFor: string;
  questions: readonly { id: string; title: string; choices: Record<string, string> }[];
}
export function reviewPack(takes: readonly Shared[], now: number, blind?: BlindReview) {
  const data = JSON.stringify(
    takes.map((t) => t.notes.map((n) => [n.pitch, round(n.at), round(n.duration)]))
  ).replaceAll('<', '\\u003c');
  const cards = takes
    .map(
      (t, i) =>
        `<article><button type="button" data-take="${i}">Play</button><div><strong>${escape(
          t.title
        )}</strong><small>${escape(t.detail)}${blind ? '' : ' · ' + date.format(t.ts)}</small><progress max="1" value="0"></progress></div></article>`
    )
    .join('');
  const form = criteria
    .map(
      (c) =>
        `<fieldset><legend>${escape(c.title)}</legend>${c.levels
          .map(
            (level, i) =>
              `<label><input type="radio" name="${c.id}" value="${i + 1}"><b>${i + 1}</b> ${escape(level)}</label>`
          )
          .join('')}</fieldset>`
    )
    .join('');
  const options = takes
    .map(
      (t) =>
        `<option value="${escape(t.id)}">${escape(t.title)} · ${date.format(t.ts)}</option>`
    )
    .join('');
  const blindForm = blind?.questions
    .map(
      (q) =>
        `<fieldset><legend>${escape(q.title)}</legend>${Object.entries(q.choices)
          .map(
            ([id, label]) =>
              `<label><input required type="radio" name="${escape(q.id)}" value="${escape(id)}"> ${escape(label)}</label>`
          )
          .join('')}</fieldset>`
    )
    .join('');
  const feedback = blind
    ? `<input type="hidden" name="pair" value="${escape(blind.pair)}">${blindForm}<label>One thing to practise next<textarea required name="next" maxlength="300"></textarea></label>`
    : `${form}
<p><label>What already works<textarea name="strength" maxlength="1000"></textarea></label></p>
<p><label>One thing to work on next<textarea name="next" maxlength="1000"></textarea></label></p>
<p><label>Which take is that about?<select name="entry">${options}</select></label></p>
<p><label>Your name, if you like<input type="text" name="by" maxlength="80"></label></p>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Piano takes for review</title>
<style>
body{font:16px/1.55 system-ui,sans-serif;color:#26232a;background:#faf6ec;max-width:720px;margin:auto;padding:32px 20px 60px}
h1,h2{font-family:Georgia,serif;font-weight:400;letter-spacing:-.03em;line-height:1.15}h1{font-size:38px;margin:0 0 8px}h2{margin:36px 0 8px}
article,fieldset{border:1px solid #d9cfbd;border-radius:12px;background:#fffdf8;margin:12px 0;padding:14px 18px}
article{display:flex;gap:16px;align-items:center}article div{flex:1}small{display:block;color:#6a6054}
progress{width:100%;height:6px;margin-top:8px;accent-color:#b3782a}
button{font:600 15px system-ui;padding:10px 18px;border:0;border-radius:10px;background:#26232a;color:#fff;cursor:pointer}
legend{font-weight:600;padding:0 6px}label{display:block;padding:5px 0}textarea,input[type=text],select{width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1px solid #cbbfa9;border-radius:9px;background:#fff}
textarea{min-height:84px}#code{font:12px ui-monospace,monospace}
</style></head><body>
${
  blind
    ? `<h1>Two takes, one passage</h1><p>${escape(blind.listenFor)}</p>${blind.score.map((line, i) => `<img width="100%" alt="Score line ${i + 1}" src="data:image/svg+xml;charset=utf-8,${escape(encodeURIComponent(line))}">`).join('')}`
    : `<small>Prepared ${date.format(now)}</small>
<h1>Takes for you to hear</h1>
<p>These were played on a keyboard that sends the same loudness for every note. Please leave dynamics out. Timing, note lengths and wrong notes are exactly as played.</p>`
}
${cards}
<h2>Your feedback</h2>
${blind ? '' : '<p>Mark only what you can judge. For posture, watch in person or on video.</p>'}
<form>${feedback}
<button>Copy feedback code</button></form>
<p id="done" role="status"></p><textarea id="code" readonly hidden></textarea>
<script>
var takes=${data};
// Notes are placed on the audio clock a few seconds ahead, so a long piece
// doesn't create thousands of sounds at once.
var ctx,out,active;
function stop(){if(!active)return;out.gain.cancelScheduledValues(0);out.gain.value=0;cancelAnimationFrame(active.frame);clearTimeout(active.timer);active.button.textContent='Play';active.bar.value=0;active=null}
function note(p,at,d){[1,2,3,4,5].forEach(function(k){var o=ctx.createOscillator(),g=ctx.createGain(),f=440*Math.pow(2,(p-69)/12)*k;if(f>9000)return;o.frequency.value=f;var end=at+Math.max(.08,d);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(.16/Math.pow(k,1.5),at+.006);g.gain.exponentialRampToValueAtTime(.16/Math.pow(k,1.5)*Math.exp(-d*(1+k*.6)),end);g.gain.linearRampToValueAtTime(0,end+.09);o.connect(g);g.connect(out);o.start(at);o.stop(end+.1)})}
document.querySelectorAll('[data-take]').forEach(function(b){b.onclick=function(){var same=active&&active.button===b;stop();if(same)return;ctx=ctx||new AudioContext();ctx.resume();out=ctx.createGain();out.connect(ctx.destination);var start=ctx.currentTime+.15,length=0,i=0,list=takes[b.dataset.take].slice().sort(function(x,y){return x[1]-y[1]});list.forEach(function(n){length=Math.max(length,n[1]+n[2])});b.textContent='Stop';active={button:b,bar:b.parentNode.querySelector('progress')};(function feed(){if(!active||active.button!==b)return;while(i<list.length&&start+list[i][1]<ctx.currentTime+3){note(list[i][0],start+list[i][1],list[i][2]);i++}if(i<list.length)active.timer=setTimeout(feed,500)})();(function tick(){if(!active||active.button!==b)return;var x=(ctx.currentTime-start)/length;if(x>=1.02)return stop();active.bar.value=Math.max(0,x);active.frame=requestAnimationFrame(tick)})()}});
document.querySelector('form').onsubmit=function(e){e.preventDefault();var f=new FormData(e.target),marks={};${JSON.stringify(criteria.map((c) => c.id))}.forEach(function(id){if(f.get(id))marks[id]=Number(f.get(id))});if(${!!blind}&&!f.get('next').trim()){document.getElementById('done').textContent='Please add one suggestion.';return}var json=JSON.stringify(${blind ? 'Object.fromEntries(f)' : `{marks:marks,strength:f.get('strength'),next:f.get('next'),entry:f.get('entry'),by:f.get('by')}`});var bytes=new TextEncoder().encode(json),s='';bytes.forEach(function(b){s+=String.fromCharCode(b)});var code='${blind ? 'AB1' : 'LP1'}.'+btoa(s),box=document.getElementById('code');box.hidden=false;box.value=code;box.select();var say=document.getElementById('done');say.textContent='Send this code back.';if(navigator.clipboard)navigator.clipboard.writeText(code).then(function(){say.textContent='Copied. Send this code back.'},function(){})};
</script></body></html>`;
}

export function packName(now: number) {
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, '0');
  return `piano-review-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.html`;
}
