/** Gráficas SVG propias, sin dependencias. Siempre se acompañan de una lista con texto. */

export function Donut({
  segments,
  label,
  center,
  size = 168,
}: {
  segments: { value: number; color: string }[];
  /** Descripción para lectores de pantalla. */
  label: string;
  center?: React.ReactNode;
  size?: number;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  const r = 15.915; // circunferencia = 100
  let offset = 25; // arranca arriba
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg role="img" aria-label={label} viewBox="0 0 42 42" width={size} height={size}>
        <circle cx="21" cy="21" r={r} fill="none" stroke="#eef1ef" strokeWidth="5" />
        {total > 0 &&
          segments.map((s, i) => {
            const len = (s.value / total) * 100;
            const el = (
              <circle
                key={i}
                cx="21"
                cy="21"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="5"
                strokeDasharray={`${Math.max(len - 0.6, 0.01)} ${100 - Math.max(len - 0.6, 0.01)}`}
                strokeDashoffset={offset}
              />
            );
            offset -= len;
            return el;
          })}
      </svg>
      {center && <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{center}</div>}
    </div>
  );
}

const barTone = { ok: 'bg-nopal', near: 'bg-[#d49a1c]', over: 'bg-jamaica', neutral: 'bg-pino' } as const;

export function ProgressBar({ pct, tone = 'neutral', label, className = '' }: { pct: number; tone?: keyof typeof barTone; label: string; className?: string }) {
  const v = Math.max(0, Math.min(100, pct));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      className={`h-2.5 w-full overflow-hidden rounded-full bg-[#eef1ef] ${className}`}
    >
      <div className={`h-full rounded-full ${barTone[tone]}`} style={{ width: `${v}%` }} />
    </div>
  );
}

/** Línea simple de una serie (por ejemplo el peso). Los valores exactos van siempre en texto aparte. */
export function Sparkline({ points, label, width = 320, height = 96 }: { points: number[]; label: string; width?: number; height?: number }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const pad = 8;
  const xy = points.map((v, i) => [pad + (i / (points.length - 1)) * (width - 2 * pad), height - pad - ((v - min) / span) * (height - 2 * pad)] as const);
  const line = xy.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${xy.at(-1)![0].toFixed(1)} ${height - pad} L${xy[0]![0].toFixed(1)} ${height - pad} Z`;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${width} ${height}`} className="h-24 w-full max-w-sm">
      <path d={area} fill="#ddefea" />
      <path d={line} fill="none" stroke="#0f4c45" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === xy.length - 1 ? 4.5 : 3} fill={i === xy.length - 1 ? '#f5a524' : '#0f4c45'} />)}
    </svg>
  );
}
