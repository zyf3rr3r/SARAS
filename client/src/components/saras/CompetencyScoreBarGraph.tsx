import React from "react";
import { StudentCompetencyResult } from "@/api/services";
import { Award, Lock, CheckCircle2 } from "lucide-react";

interface Props {
  competencies: StudentCompetencyResult[];
  isReleased: boolean;
  className?: string;
}

export default function CompetencyScoreBarGraph({
  competencies,
  isReleased,
  className = "",
}: Props) {
  // 7.3 Visibility rule: If not released, show neutral pending state
  if (!isReleased) {
    return (
      <div className={`rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-6 shadow-xs ${className}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EE] pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
              <Award size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[#1D2433] truncate">
                Skill Scores
              </h3>
              <p className="text-xs text-[#667085] truncate">
                Scores across your assigned skill areas
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] border border-[#B45309]/30 px-2.5 py-1 text-xs font-bold text-[#B45309] shrink-0">
            <Lock size={12} />
            Pending Release
          </span>
        </div>

        <div className="py-7 text-center space-y-1.5">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F6F7FB] text-[#667085] border border-[#E4E7EE]">
            <Lock size={18} className="text-[#667085]" />
          </div>
          <h4 className="text-sm font-bold text-[#1D2433]">
            Results Not Yet Released
          </h4>
          <p className="max-w-sm mx-auto text-xs text-[#667085] leading-relaxed">
            Scores appear here once your proctor confirms and releases your results.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-6 shadow-xs ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4E7EE] pb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-[#2A4AA8]">
            <Award size={20} />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#1D2433] truncate">
              Skill Score Breakdown
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#BFF5D9]/60 border border-[#0A6B0A]/30 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A]">
            <CheckCircle2 size={12} />
            Released
          </span>
        </div>
      </div>

      {/* Bar Chart Container */}
      <div className="pt-6 space-y-5">
        {competencies.map((comp) => {
          const score = comp.score;
          const maxScore = comp.max_score;
          const pct = score !== null && maxScore !== null && maxScore > 0
            ? (score / maxScore) * 100
            : null;
          const percent = pct !== null && pct >= 0 && pct <= 100 ? pct : null;

          return (
            <div key={comp.key} className="space-y-1.5">
              <div className="flex items-baseline justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-[#1D2433] truncate">
                    {comp.name}
                  </span>
                  <span className="text-[11px] text-[#667085] hidden sm:inline">
                    ({comp.desc})
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {score !== null && Number.isFinite(score) ? (
                    <>
                      <span className="font-mono text-sm font-black text-[#1D2433] tabular-nums">
                        {score.toFixed(1)}
                      </span>
                      {maxScore !== null && percent !== null && (
                        <span className="text-[11px] font-semibold text-[#64748B]">
                          / {maxScore.toFixed(1)} pts ({percent.toFixed(1)}%)
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-xs font-medium text-[#64748B]">N/A</span>
                  )}
                </div>
              </div>

              {percent !== null && (
                <div className="relative h-6 w-full rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] overflow-hidden">
                  <div
                    className="h-full rounded-md bg-[#2A4AA8] transition-all duration-500"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              )}
            </div>
          );
        })}

      </div>
    </div>
  );
}
