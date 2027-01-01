type Point = { label: string; v: number };
const xs = (i: number, n: number, w: number) => n < 2 ? w / 2 : 18 + (i * (w - 36)) / (n - 1);

export function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points={values.map((v, i) => `${xs(i, values.length, 100)},${26 - (v / max) * 22}`).join(' ')} /></svg>;
}
export function Line({ points, unit }: { points: Point[]; unit: string }) {
  const max = Math.max(1, ...points.map(p => p.v)), n = points.length, y = (v: number) => 130 - (v / max) * 105, step = Math.ceil(n / 7);
  return <svg className="chartsvg" viewBox="0 0 320 150" role="img" aria-label={points.map(p => `${p.label}: ${p.v} ${unit}`).join(', ')}>
    <line x1="8" y1="130" x2="312" y2="130" className="axis" />
    <polyline className="line" points={points.map((p, i) => `${xs(i, n, 320)},${y(p.v)}`).join(' ')} />
    {points.map((p, i) => <g key={i}><circle cx={xs(i, n, 320)} cy={y(p.v)} r="3.5" />{p.v > 0 && <text x={xs(i, n, 320)} y={y(p.v) - 8}>{p.v}</text>}{i % step === 0 && <text x={xs(i, n, 320)} y="145">{p.label}</text>}</g>)}
  </svg>;
}
export function Grouped({ rows, names }: { rows: { label: string; a: number; b: number }[]; names: [string, string] }) {
  const max = Math.max(1, ...rows.flatMap(r => [r.a, r.b])), slot = 304 / rows.length, w = Math.min(slot * 0.38, 18), step = Math.ceil(rows.length / 7);
  return <><div className="legend"><span><i className="got" />{names[0]}</span><span><i className="owed" />{names[1]}</span></div>
    <svg className="chartsvg" viewBox="0 0 320 150" role="img" aria-label={rows.map(r => `${r.label}: ${names[0]} Rs ${r.a}, ${names[1]} Rs ${r.b}`).join(', ')}>
      <line x1="8" y1="130" x2="312" y2="130" className="axis" /><text x="8" y="10" style={{ textAnchor: 'start' }}>{rows.some(r => r.a || r.b) ? `Rs ${max}` : '—'}</text>
      {rows.map((r, i) => { const mid = 8 + slot * (i + 0.5); return <g key={i}><rect className="got" x={mid - w - 1} y={130 - (r.a / max) * 110} width={w} height={(r.a / max) * 110} rx="2" /><rect className="owed" x={mid + 1} y={130 - (r.b / max) * 110} width={w} height={(r.b / max) * 110} rx="2" />{i % step === 0 && <text x={mid} y="145">{r.label}</text>}</g>; })}
    </svg></>;
}
export function Stacked({ parts, total }: { parts: { name: string; v: number; cls: string }[]; total: string }) {
  const sum = parts.reduce((n, p) => n + p.v, 0) || 1;
  return <><div className="stacked">{parts.map(p => <i key={p.name} className={p.cls} style={{ width: `${(p.v / sum) * 100}%` }} />)}</div>
    <div className="legend">{parts.map(p => <span key={p.name}><i className={p.cls} />{p.name}: <bdi>{p.v} kg ({p === parts[0] ? Math.round((p.v / sum) * 100) : 100 - Math.round((parts[0].v / sum) * 100)}%)</bdi></span>)}</div><small>{total}</small></>;
}
