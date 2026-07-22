/** Animated score ring — green when passing (>=75), amber for provisional, red when failing */
import { useEffect, useState } from "react";

export default function ScoreRing({
  score,
  size = 148,
  stroke = 12,
  color,
  label = "/ 100",
}: {
  score: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
}) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setProgress(score), 150);
    return () => clearTimeout(t);
  }, [score]);

  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ringColor = color ?? (score >= 75 ? "#0A6B0A" : score >= 60 ? "#B45309" : "#D92D20");

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E4E7EE" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ringColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (progress / 100) * c}
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-4xl font-bold" style={{ color: ringColor }}>
          {score}
        </span>
        <span className="text-xs text-[#667085]">{label}</span>
      </div>
    </div>
  );
}
