// Just enough of the zip format to open a compressed MusicXML file.

const MOST = 40_000_000;

async function inflate(data: Uint8Array<ArrayBuffer>) {
  const stream = new Blob([data])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    // A small file can unpack into an enormous one.
    if (size > MOST) {
      await reader.cancel();
      throw new Error('That file is too big to open.');
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** The names in an archive, and a way to read each one. */
export function unzip(bytes: Uint8Array<ArrayBuffer>) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('That compressed file is damaged.');
  const files = new Map<string, () => Promise<Uint8Array>>();
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    if (view.getUint32(at, true) !== 0x02014b50) break;
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const name = view.getUint16(at + 28, true);
    const start = view.getUint32(at + 42, true);
    const label = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name));
    files.set(label, async () => {
      const from =
        start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
      const data = bytes.slice(from, from + size);
      if (method === 0) return data;
      if (method !== 8)
        throw new Error('That compressed file uses a format the app can’t open.');
      return inflate(data);
    });
    at += 46 + name + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}
