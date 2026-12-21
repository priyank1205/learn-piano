import { summary, voice, type Analysis } from './sound.ts';
import './room.css';
export default function Listening({
  report,
  pair,
}: {
  report?: { result?: Analysis; message?: string; truncated?: boolean };
  pair?: number[];
}) {
  if (!report?.result)
    return <small role="status">{report?.message ?? 'Listening on this device…'}</small>;
  const a = report.result;
  return (
    <div className="train-analysis" role="status">
      <div className="train-wave" aria-hidden="true">
        {a.bars.map((h, i) => (
          <i key={i} style={{ height: Math.max(5, h * 100) + '%' }} />
        ))}
      </div>
      <p>{summary(a)}</p>
      {pair && !a.clipped && <p>{voice(a)}</p>}
      <small>
        {report.truncated ? 'First 45 seconds · ' : ''}
        {!a.clipped && 'Typical range · ' + a.spread + ' dB. '}Room sound and mic gain
        affect these estimates.
      </small>
    </div>
  );
}
