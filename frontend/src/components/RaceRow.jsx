export default function RaceRow({ label, ms, maxMs, kind }) {
  const width = maxMs > 0 ? Math.max(3, (ms / maxMs) * 100) : 3;
  return (
    <div className="race-row">
      <span className="race-label">{label}</span>
      <div className="race-track">
        <div className={`race-fill ${kind}`} style={{ width: `${width}%` }} />
      </div>
      <span className="race-time">{ms.toFixed(4)} ms</span>
    </div>
  );
}
