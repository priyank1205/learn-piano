import { keep, type Project } from './plan.ts';

export function card(p: Project) {
  return [
    p.source.title,
    p.bars ? 'Bars · ' + p.bars.join('–') : '',
    'My intention · ' + p.map?.intent,
    'Clue in the score · ' + p.map?.spot,
    'My choice · ' + keep(p),
    'What I heard · ' + p.choice?.why,
    'My rehearsal · ' + p.rehearsal,
    p.landmark ? 'Restart · ' + p.landmark : '',
    p.returns?.[0] ? 'My next adjustment · ' + p.returns[0].change : '',
  ]
    .filter(Boolean)
    .join('\n');
}
export function download(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
