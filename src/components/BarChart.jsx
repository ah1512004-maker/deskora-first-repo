import { useState } from 'react';

/**
 * Single-series bar chart: thin bars with 4px rounded tops anchored to the
 * baseline, a recessive grid, a hover tooltip per bar and a table view.
 * data: [{ label, fullLabel, value }]
 */
export default function BarChart({ data, title, unit = 'tickets', height = 200 }) {
  const [hover, setHover] = useState(null);
  const [asTable, setAsTable] = useState(false);

  const width = 560;
  const pad = { top: 12, right: 8, bottom: 26, left: 30 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(...data.map((d) => d.value), 1);
  const step = max <= 4 ? 1 : Math.ceil(max / 4);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const slot = innerW / data.length;
  const barW = Math.min(36, slot * 0.55);
  const y = (v) => pad.top + innerH - (v / top) * innerH;

  const barPath = (x, v) => {
    const h = (v / top) * innerH;
    if (h <= 0) return '';
    const r = Math.min(4, h, barW / 2);
    const yTop = pad.top + innerH - h;
    const base = pad.top + innerH;
    return `M${x},${base} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + barW - r} Q${x + barW},${yTop} ${x + barW},${yTop + r} V${base} Z`;
  };

  return (
    <figure className="chart">
      <div className="chart-head">
        <figcaption>{title}</figcaption>
        <button type="button" className="btn btn-text btn-sm" onClick={() => setAsTable(!asTable)} aria-pressed={asTable}>
          {asTable ? 'Show chart' : 'Show table'}
        </button>
      </div>

      {asTable ? (
        <table className="table compact">
          <thead><tr><th scope="col">Day</th><th scope="col" className="num">New {unit}</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.fullLabel}><td>{d.fullLabel}</td><td className="num">{d.value}</td></tr>)}</tbody>
        </table>
      ) : (
        <div className="chart-plot">
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}. ${data.map((d) => `${d.fullLabel}: ${d.value}`).join(', ')}`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'chart-baseline' : 'chart-grid'} />
                <text x={pad.left - 8} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">{t}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = pad.left + slot * i + (slot - barW) / 2;
              return (
                <g key={d.fullLabel}>
                  <path d={barPath(x, d.value)} className={`chart-bar${hover === i ? ' active' : ''}`} />
                  <text x={x + barW / 2} y={height - 8} className="chart-tick" textAnchor="middle">{d.label}</text>
                  {/* Hit area larger than the bar */}
                  <rect
                    x={pad.left + slot * i}
                    y={pad.top}
                    width={slot}
                    height={innerH}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                  />
                </g>
              );
            })}
          </svg>
          {hover !== null && (
            <div
              className="chart-tooltip"
              style={{
                left: `${((pad.left + slot * hover + slot / 2) / width) * 100}%`,
                top: `${(y(data[hover].value) / height) * 100}%`,
              }}
            >
              <strong>{data[hover].value} {unit}</strong>
              <span>{data[hover].fullLabel}</span>
            </div>
          )}
        </div>
      )}
    </figure>
  );
}
