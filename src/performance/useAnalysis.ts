import { useEffect, useState } from 'react';
import { analyse, type Analysis } from './sound.ts';
export function useAnalysis(file?: Blob, pair?: number[]) {
  const [report, set] = useState<{
    file: Blob;
    low?: number;
    high?: number;
    result?: Analysis;
    message?: string;
    truncated?: boolean;
    seconds?: number;
  }>();
  const low = pair?.[0],
    high = pair?.[1];
  useEffect(() => {
    let live = true;
    if (!file) return;
    async function read(file: Blob) {
      if (file.size > 20 * 1024 * 1024) {
        set({ file, message: 'Choose a file under 20 MB for feedback.' });
        return;
      }
      try {
        const decoder = new OfflineAudioContext(1, 1, 22050);
        const buffer = await decoder.decodeAudioData(await file.arrayBuffer());
        if (!live) return;
        const data = buffer.getChannelData(0).slice(0, buffer.sampleRate * 45);
        if (buffer.numberOfChannels > 1) {
          const other = buffer.getChannelData(1);
          for (let i = 0; i < data.length; i++) data[i] = (data[i]! + other[i]!) / 2;
        }
        const result = analyse(
          data,
          buffer.sampleRate,
          low && high ? [low, high] : undefined
        );
        set({
          file,
          low,
          high,
          result,
          seconds: buffer.duration,
          truncated: buffer.duration > 45,
          message: result
            ? undefined
            : 'Too little sound to compare. Record a few clear notes.',
        });
      } catch {
        if (live)
          set({ file, message: 'Couldn’t analyse this audio. Try a short WAV file.' });
      }
    }
    void read(file);
    return () => {
      live = false;
    };
  }, [file, low, high]);
  return report?.file === file &&
    (!report?.result || (report.low === low && report.high === high))
    ? report
    : undefined;
}
