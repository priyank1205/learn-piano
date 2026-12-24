// A small XML reader. Score files are written by programs, so this needs to
// handle well-formed files and say no to anything else.

export interface Node {
  name: string;
  attrs: Record<string, string>;
  children: Node[];
  text: string;
}

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: '’',
};
const plain = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, code: string) =>
    code[0] !== '#'
      ? (entities[code] ?? all)
      : String.fromCodePoint(
          Math.min(
            0x10ffff,
            /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1))
          )
        )
  );

export function parseXml(source: string): Node {
  const root: Node = { name: '', attrs: {}, children: [], text: '' };
  const open = [root];
  const token =
    /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE(?:[^>[]|\[[\s\S]*?\])*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|[^<]+/g;
  for (const [all, data, close, name, attrs = '', empty] of source.matchAll(token)) {
    const here = open.at(-1)!;
    if (close) {
      if (here.name !== close)
        throw new Error('That file is damaged, so it can’t be read.');
      open.pop();
    } else if (name) {
      const node: Node = { name, attrs: {}, children: [], text: '' };
      for (const [, key, a, b] of attrs.matchAll(
        /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
      ))
        node.attrs[key!] = plain(a ?? b ?? '');
      here.children.push(node);
      if (!empty) open.push(node);
    } else if (data !== undefined) here.text += data;
    else if (all[0] !== '<') here.text += plain(all);
  }
  if (open.length > 1 || !root.children.length)
    throw new Error('That file is damaged, so it can’t be read.');
  return root.children.at(-1)!;
}

export const all = (node: Node | undefined, name: string) =>
  node?.children.filter((c) => c.name === name) ?? [];
/** Follow a path of names down, as in 'attributes/time/beats'. */
export const get = (node: Node | undefined, path: string): Node | undefined =>
  path
    .split('/')
    .reduce<Node | undefined>(
      (at, name) => at?.children.find((c) => c.name === name),
      node
    );
export const text = (node: Node | undefined, path = '') =>
  (path ? get(node, path) : node)?.text.trim() ?? '';
export const number = (node: Node | undefined, path = '') => {
  const value = text(node, path);
  return value === '' || !Number.isFinite(Number(value)) ? undefined : Number(value);
};
