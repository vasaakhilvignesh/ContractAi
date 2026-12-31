import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { contractsApi } from "../api/services";
import type { ContractResponse, RiskSignalResponse } from "../api/types";
import { RiskBadge, StatusBadge } from "../components/ui/Badge";
import { ApiError } from "../api/client";

export default function RiskMonitor() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string | null>(null);
  const [filterSeverity, setFilterSeverity] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [allRisks, setAllRisks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    contractsApi
      .list({ limit: 50 })
      .then(async (contractsRes) => {
        if (contractsRes.items && contractsRes.items.length > 0) {
          const riskPromises = contractsRes.items.map((c: ContractResponse) =>
            contractsApi
              .getRisks(c.id)
              .then((res) =>
                (res.signals || []).map((r: RiskSignalResponse) => ({
                  id: r.id,
                  contractId: r.contract_id,
                  contractName: c.title,
                  vendor: c.vendor || c.title,
                  severity: r.severity || "medium",
                  type: r.rule_name || r.category,
                  rule: r.rule_id,
                  summary: r.description,
                  extractedFact: r.reason,
                  sourceClause: r.category,
                  sourcePage: 1,
                  evidenceSnippet: r.reason,
                  detectedDate: r.detected_at.split("T")[0],
                  status: "open",
                  recommendedAction: r.suggested_action || "Review terms with counsel.",
                }))
              )
              .catch(() => [])
          );

          const results = await Promise.all(riskPromises);
          setAllRisks(results.flat());
        } else {
          setAllRisks([]);
        }
      })
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : "Failed to load risk signals from backend.");
        setAllRisks([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const counts = {
    critical: allRisks.filter((r) => r.severity === "critical").length,
    high: allRisks.filter((r) => r.severity === "high").length,
    medium: allRisks.filter((r) => r.severity === "medium").length,
    low: allRisks.filter((r) => r.severity === "low").length,
  };

  const filtered = allRisks.filter((r) => {
    const matchSev = filterSeverity === "all" || r.severity === filterSeverity;
    const matchStatus = filterStatus === "all" || r.status === filterStatus;
    return matchSev && matchStatus;
  });

  const selectedRisk = allRisks.find((r) => r.id === selected);

  return (
    <div className="p-6 max-w-screen-xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Risk Monitor</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Deterministic risk signals evaluated by backend risk engine across your portfolio
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          { label: "Critical", count: counts.critical, color: "red", bg: "bg-red-50", text: "text-red-700", border: "border-red-200", bar: "bg-red-500" },
          { label: "High", count: counts.high, color: "orange", bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200", bar: "bg-orange-500" },
          { label: "Medium", count: counts.medium, color: "amber", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", bar: "bg-amber-500" },
          { label: "Low", count: counts.low, color: "green", bg: "bg-green-50", text: "text-green-700", border: "border-green-200", bar: "bg-green-500" },
        ].map((s) => (
          <button
            key={s.label}
            onClick={() => setFilterSeverity(filterSeverity === s.label.toLowerCase() ? "all" : s.label.toLowerCase())}
            className={`${s.bg} border ${s.border} rounded-lg p-4 text-left hover:shadow-sm transition-all ${
              filterSeverity === s.label.toLowerCase()
                ? "ring-2 ring-offset-1 " +
                  (s.label === "Critical"
                    ? "ring-red-400"
                    : s.label === "High"
                    ? "ring-orange-400"
                    : s.label === "Medium"
                    ? "ring-amber-400"
                    : "ring-green-400")
                : ""
            }`}
          >
            <div className={`text-3xl font-bold ${s.text} leading-none`}>{s.count}</div>
            <div className={`text-xs font-semibold ${s.text} mt-1`}>{s.label} Risk</div>
            <div
              className={`h-1 ${s.bar} rounded-full mt-3 opacity-60`}
              style={{ width: `${allRisks.length > 0 ? (s.count / allRisks.length) * 100 : 0}%` }}
            />
          </button>
        ))}
      </div>

      <div className="flex gap-4">
        {/* Risk Table */}
        <div className="flex-1 min-w-0">
          <div className="bg-white border border-[var(--border)] rounded-lg p-3 mb-3 flex items-center gap-3">
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="px-3 py-1.5 text-sm border border-[var(--border)] rounded bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-1.5 text-sm border border-[var(--border)] rounded bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="reviewed">Reviewed</option>
              <option value="resolved">Resolved</option>
            </select>
            <span className="text-xs text-slate-400 ml-auto">{filtered.length} signals</span>
          </div>

          <div className="bg-white border border-[var(--border)] rounded-lg overflow-hidden shadow-sm">
            {loading ? (
              <div className="py-16 text-center text-slate-400 flex flex-col items-center gap-2">
                <div className="w-6 h-6 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
                <p className="text-xs">Evaluating risk signals across portfolio...</p>
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-[var(--border)] text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Risk Signal</th>
                    <th className="px-4 py-3">Severity</th>
                    <th className="px-4 py-3">Contract / Vendor</th>
                    <th className="px-4 py-3">Triggered Rule</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-slate-400 text-xs">
                        {allRisks.length === 0
                          ? "No risk signals detected yet. Upload and analyze contracts to run deterministic risk rules."
                          : "No risk signals match the selected filters."}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((risk) => (
                      <tr
                        key={risk.id}
                        onClick={() => setSelected(selected === risk.id ? null : risk.id)}
                        className={`hover:bg-slate-50 cursor-pointer transition-colors ${
                          selected === risk.id ? "bg-red-50/50" : ""
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900 text-xs leading-snug max-w-xs">{risk.summary}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{risk.type}</div>
                        </td>
                        <td className="px-4 py-3">
                          <RiskBadge level={risk.severity} size="sm" />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{risk.vendor}</td>
                        <td className="px-4 py-3 text-xs font-mono text-slate-500">{risk.rule}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={risk.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Detail Panel */}
        {selectedRisk && (
          <div className="w-96 flex-shrink-0">
            <div className="bg-white border border-[var(--border)] rounded-lg overflow-hidden sticky top-4 shadow-sm">
              <div
                className={`px-4 py-3 border-b border-[var(--border)] ${
                  selectedRisk.severity === "critical"
                    ? "bg-red-50"
                    : selectedRisk.severity === "high"
                    ? "bg-orange-50"
                    : selectedRisk.severity === "medium"
                    ? "bg-amber-50"
                    : "bg-green-50"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <RiskBadge level={selectedRisk.severity} />
                      <StatusBadge status={selectedRisk.status} />
                    </div>
                    <h3 className="font-semibold text-slate-900 text-sm">{selectedRisk.type}</h3>
                  </div>
                  <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600 ml-2">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-4 overflow-y-auto max-h-[calc(100vh-280px)]">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Risk Summary</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{selectedRisk.summary}</p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Triggered Rule</p>
                  <div className="bg-slate-50 border border-[var(--border)] rounded px-3 py-2">
                    <code className="text-xs text-slate-700 font-mono">{selectedRisk.rule}</code>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Extracted Reason / Fact</p>
                  <p className="text-sm font-medium text-slate-800">{selectedRisk.extractedFact}</p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Evidence</p>
                    <span className="text-xs text-slate-400 font-mono">Page {selectedRisk.sourcePage}</span>
                  </div>
                  <div className="text-xs text-slate-500 mb-1 font-medium">{selectedRisk.sourceClause}</div>
                  <blockquote className="text-sm text-slate-700 italic bg-amber-50 border-l-4 border-amber-400 px-3 py-2.5 rounded-r leading-relaxed">
                    {selectedRisk.evidenceSnippet}
                  </blockquote>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Recommended Action</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{selectedRisk.recommendedAction}</p>
                </div>

                <div className="border-t border-[var(--border)] pt-4 flex gap-2">
                  <button
                    onClick={() => navigate(`/contracts/${selectedRisk.contractId}`)}
                    className="flex-1 px-3 py-2 text-xs font-medium border border-[var(--border)] rounded text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Open Contract
                  </button>
                  <button
                    onClick={() => navigate(`/analyst?contractId=${selectedRisk.contractId}`)}
                    className="flex-1 px-3 py-2 text-xs font-medium bg-[var(--primary)] text-white rounded hover:bg-[#16304f] transition-colors"
                  >
                    Analyze Risk
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
