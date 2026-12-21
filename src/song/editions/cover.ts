import type { Piece } from '../catalog.ts';
// The skyline and the stars trace this piece's actual theme.
export function cover(song: Piece) {
  const seed = [...song.title].reduce((n, c) => (31 * n + c.charCodeAt(0)) % 997, 0);
  const palette = [
    ['1d2237', '815068', 'ffd69d'],
    ['0c2034', '315d73', '8eefe3'],
    ['1d192b', '67598b', 'ffd8ab'],
    ['182526', '37796d', 'faf0be'],
    ['251a2a', '904943', 'ffcb91'],
  ][seed % 5]!;
  const [night, sky, light] = palette;
  const notes = song.bars.flatMap((b) => b.right.map(([p]) => p));
  const dots = notes.map((p, i) => [100 + (365 * i) / notes.length, 120 - (p - 60) * 6]);
  const wave = (y: number, h: number) =>
    dots
      .map(
        ([x, z], i) =>
          'Q' +
          (x! - 18) +
          ' ' +
          (y + z! * h + 15 * Math.sin(i + seed)) +
          ' ' +
          x +
          ' ' +
          (y + z! * h)
      )
      .join(' ');
  const scene = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 260"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#${night}"/><stop offset="1" stop-color="#${sky}"/></linearGradient></defs><rect width="480" height="260" fill="url(#g)"/><circle cx="${288 + (seed % 96)}" cy="${85 + (seed % 37)}" r="${36 + (seed % 24)}" fill="#${light}"/>${[0, 1, 2].map((i) => `<path d="M0 160 ${wave(60 + i * 46, 0.88 - i * 0.15)} L480 ${135 + i * 39}V260H0Z" fill="#${night}" opacity="${0.47 + 0.24 * i}"/>`).join('')}${dots.map(([x, y]) => `<circle cx="${x}" cy="${y! - 25}" r="1.3" fill="#fff" opacity=".75"/>`).join('')}</svg>`;
  return 'url("data:image/svg+xml,' + encodeURIComponent(scene) + '")';
}
