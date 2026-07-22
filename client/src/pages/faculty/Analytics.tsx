/** C4 Analytics Dashboard — filters, histogram, AI-vs-faculty agreement scatter,
 * grading-time bars, competency heatmap, pass-rate trend, export buttons. */
import AppShell from "@/components/saras/AppShell";
import { analytics, kpis } from "@/lib/mockData";
import { Download, FileText } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function heatColor(v: number) {
  // mint (#BFF5D9) → royal blue (#2A4AA8) scale for 70–90
  const t = Math.max(0, Math.min(1, (v - 70) / 20));
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(191, 42)}, ${mix(245, 74)}, ${mix(217, 168)})`;
}

export default function Analytics() {
  return (
    <AppShell role="faculty" title="Analytics Dashboard">
      {/* Filters + exports */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        {["Exam batch: REV-2026-MY", "Skill area: All", "Section: All", "Jul 21 – Jul 25, 2026"].map(f => (
          <select key={f} className="h-9 rounded-lg border border-[#E4E7EE] bg-white px-3 text-xs font-medium text-[#1D2433]">
            <option>{f}</option>
          </select>
        ))}
        <div className="ml-auto flex gap-2">
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EE] bg-white px-3 py-2 text-xs font-semibold text-[#667085] hover:bg-[#F6F7FB]">
            <FileText size={13} /> Export PDF
          </button>
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EE] bg-white px-3 py-2 text-xs font-semibold text-[#667085] hover:bg-[#F6F7FB]">
            <Download size={13} /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Submissions", value: String(analytics.totalSubmissions) },
          { label: "Avg Final Score", value: analytics.avgFinalScore.toFixed(1) },
          { label: "AI–Faculty Agreement", value: analytics.agreement + "%" },
          { label: "Avg Grading Time", value: kpis.avgGradingMin + " min", sub: `vs ${kpis.manualGradingMin} min manual · ↓84%` },
        ].map(k => (
          <div key={k.label} className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <div className="text-xs font-medium text-[#667085]">{k.label}</div>
            <div className="mt-1 text-3xl font-bold text-[#1D2433]">{k.value}</div>
            {k.sub && <div className="mt-1 text-xs font-semibold text-[#0A6B0A]">{k.sub}</div>}
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {/* Histogram */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#1D2433]">Score Distribution per Skill Area</h3>
          <p className="mb-3 text-xs text-[#667085]">Final scores, REV-2026-MY</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.histogram}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EE" />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: "#667085" }} />
                <YAxis tick={{ fontSize: 11, fill: "#667085" }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="word" name="Word" fill="#2A4AA8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="sheet" name="Spreadsheet" fill="#F5D000" radius={[3, 3, 0, 0]} />
                <Bar dataKey="prog" name="Programming" fill="#B45309" radius={[3, 3, 0, 0]} />
                <Bar dataKey="db" name="Database" fill="#0A6B0A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Agreement scatter */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#1D2433]">AI vs Faculty Score Agreement</h3>
          <p className="mb-3 text-xs text-[#667085]">Each point is a submission; closeness to the diagonal indicates agreement</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EE" />
                <XAxis dataKey="ai" name="AI score" domain={[55, 100]} tick={{ fontSize: 11, fill: "#667085" }} label={{ value: "AI provisional score", position: "insideBottom", offset: -2, fontSize: 11 }} />
                <YAxis dataKey="faculty" name="Faculty score" domain={[55, 100]} tick={{ fontSize: 11, fill: "#667085" }} />
                <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                <Scatter data={analytics.agreementScatter} fill="#2A4AA8" />
                <Line />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Grading time */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#1D2433]">Average Grading Time — Manual vs SARAS</h3>
          <p className="mb-3 text-xs text-[#667085]">Minutes per submission by skill area</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.gradingTime}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EE" />
                <XAxis dataKey="area" tick={{ fontSize: 11, fill: "#667085" }} />
                <YAxis tick={{ fontSize: 11, fill: "#667085" }} unit="m" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="manual" name="Manual" fill="#667085" radius={[3, 3, 0, 0]} />
                <Bar dataKey="saras" name="SARAS" fill="#0A6B0A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pass rate trend */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#1D2433]">Pass-Rate Trend Across Batches</h3>
          <p className="mb-3 text-xs text-[#667085]">Percentage of examinees passing all four skill areas</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.passRate}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EE" />
                <XAxis dataKey="batch" tick={{ fontSize: 11, fill: "#667085" }} />
                <YAxis domain={[70, 95]} tick={{ fontSize: 11, fill: "#667085" }} unit="%" />
                <Tooltip />
                <Line type="monotone" dataKey="rate" name="Pass rate" stroke="#2A4AA8" strokeWidth={2.5} dot={{ fill: "#F5D000", stroke: "#2A4AA8", r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Heatmap */}
      <div className="mt-6 rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-[#1D2433]">Cohort Competency Heatmap</h3>
        <p className="mb-4 text-xs text-[#667085]">Average confirmed scores by section and skill area (mint → blue = higher)</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                <th className="px-4 py-2">Section</th>
                <th className="px-4 py-2 text-center">Word</th>
                <th className="px-4 py-2 text-center">Spreadsheet</th>
                <th className="px-4 py-2 text-center">Programming</th>
                <th className="px-4 py-2 text-center">Database</th>
              </tr>
            </thead>
            <tbody>
              {analytics.heatmap.map(row => (
                <tr key={row.section}>
                  <td className="px-4 py-1.5 font-medium text-[#1D2433]">{row.section}</td>
                  {[row.word, row.sheet, row.prog, row.db].map((v, i) => (
                    <td key={i} className="px-1 py-1.5">
                      <div
                        className="rounded-md py-2 text-center font-mono text-sm font-semibold"
                        style={{ backgroundColor: heatColor(v), color: v >= 82 ? "#fff" : "#1D2433" }}>
                        {v}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

