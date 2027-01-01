// Stars turning about the celestial pole, as a long exposure records them. Decorative.
const POLE = { x: 620, y: 300 };

function buildTrails() {
  let seed = 41;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 150 }, (_, i) => {
    const r = 14 + i * 6 + random() * 5;
    const from = random() * Math.PI * 2;
    const sweep = 0.55 + random() * 0.12; // everything turns through the same angle
    const at = (a: number) => `${(POLE.x + r * Math.cos(a)).toFixed(1)} ${(POLE.y + r * Math.sin(a)).toFixed(1)}`;
    const tone = random();
    return {
      d: `M${at(from)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${at(from + sweep)}`,
      stroke: tone > 0.85 ? "#ffb59a" : tone > 0.6 ? "#b9cbe6" : "#ece9e2",
      width: 0.6 + random() ** 3 * 2,
      opacity: 0.25 + random() * 0.6,
    };
  });
}

const TRAILS = buildTrails();

export default function StarTrails({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className}>
      <g fill="none" strokeLinecap="round">
        {TRAILS.map((t) => (
          <path key={t.d} d={t.d} stroke={t.stroke} strokeWidth={t.width} opacity={t.opacity} />
        ))}
      </g>
    </svg>
  );
}
