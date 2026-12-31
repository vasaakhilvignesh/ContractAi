import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { contractsApi, obligationsApi } from "../api/services";
import type { ContractResponse, RiskSignalResponse, ObligationDetailResponse } from "../api/types";
import { RiskBadge, StatusBadge } from "../components/ui/Badge";
import { ApiError } from "../api/client";

type RiskLevel = "critical" | "high" | "medium" | "low" | "none";

function normalizeRiskLevel(level?: string | null): RiskLevel {
  const val = (level || "none").toLowerCase();
  if (val === "critical" || val === "high" || val === "medium" || val === "low" || val === "none") {
    return val;
  }
  return "none";
}

function KpiCard({
  label,
  value,
  secondary,
  accent,
  icon,
}: {
  label: string;
  value: string;
  secondary: string;
  accent?: "blue" | "amber" | "red" | "green";
  icon: React.ReactNode;
}) {
  const accentBar: Record<string, string> = {
    blue: "bg-[var(--accent)]",
    amber: "bg-amber-500",
    red: "bg-red-500",
    green: "bg-green-500",
  };
  return (
    <div className="bg-white border border-[var(--border)] rounded-lg p-5 flex flex-col gap-3 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between">
        <div
          className={`w-9 h-9 rounded flex items-center justify-center ${
            accent === "red"
              ? "bg-red-50 text-red-600"
              : accent === "amber"
              ? "bg-amber-50 text-amber-600"
              : accent === "green"
              ? "bg-green-50 text-green-600"
              : "bg-blue-50 text-blue-600"
          }`}
        >
          {icon}
        </div>
        <div className={`w-1 h-8 rounded-full ${accentBar[accent ?? "blue"]}`} />
      </div>
      <div>
        <div className="text-2xl font-bold text-slate-900 tracking-tight">{value}</div>
        <div className="text-xs font-medium text-slate-500 mt-0.5">{label}</div>
      </div>
      <div className="text-xs text-slate-400 border-t border-[var(--border)] pt-2.5">{secondary}</div>
    </div>
  );
}

function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      {action && (
        <button onClick={onAction} className="text-xs text-[var(--accent)] hover:text-blue-800 font-medium transition-colors">
          {action} →
        </button>
      )}
    </div>
  );
}

interface DashboardContract {
  id: string;
  name: string;
  vendor: string;
  status: string;
  riskLevel: RiskLevel;
  renewalDate: string | null;
  lastUpdated: string;
}

interface DashboardRisk {
  id: string;
  contractId: string;
  contractName: string;
  severity: RiskLevel;
  category: string;
  summary: string;
}

interface DashboardObligation {
  id: string;
  contractId: string;
  vendor: string;
  description: string;
  status: string;
  dueDate: string | null;
  isOverdue: boolean;
  daysUntilDue: number | null;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [contractsList, setContractsList] = useState<DashboardContract[]>([]);
  const [risksList, setRisksList] = useState<DashboardRisk[]>([]);
  const [obligationsList, setObligationsList] = useState<DashboardObligation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    contractsApi
      .list({ limit: 100 })
      .then(async (res) => {
        if (!active) return;
        const items = res.items || [];
        const mappedContracts: DashboardContract[] = items.map((c: ContractResponse) => ({
          id: c.id,
          name: c.title,
          vendor: c.vendor || c.title,
          status: c.status || "active",
          riskLevel: normalizeRiskLevel(c.risk_level),
          renewalDate: c.expiry_date || null,
          lastUpdated: c.updated_at ? c.updated_at.split("T")[0] : "—",
        }));
        setContractsList(mappedContracts);

        if (items.length === 0) {
          setRisksList([]);
          setObligationsList([]);
          return;
        }

        const [riskResults, obligationResults] = await Promise.all([
          Promise.all(
            items.map((c: ContractResponse) =>
              contractsApi
                .getRisks(c.id)
                .then((rRes) =>
                  (rRes.signals || []).map((r: RiskSignalResponse) => ({
                    id: r.id,
                    contractId: r.contract_id,
                    contractName: c.title,
                    severity: normalizeRiskLevel(r.severity),
                    category: r.category || r.rule_name || "Risk",
                    summary: r.description,
                  }))
                )
                .catch(() => [] as DashboardRisk[])
            )
          ),
          Promise.all(
            items.map((c: ContractResponse) =>
              obligationsApi
                .query(c.id)
                .then((oRes) =>
                  (oRes.obligations || []).map((o: ObligationDetailResponse) => ({
                    id: o.id,
                    contractId: o.contract_id,
                    vendor: c.vendor || c.title,
                    description: o.description,
                    status: o.derived_analysis?.is_overdue ? "overdue" : o.status || "pending",
                    dueDate: o.due_date_raw || null,
                    isOverdue: Boolean(o.derived_analysis?.is_overdue),
                    daysUntilDue: o.derived_analysis?.days_until_due ?? null,
                  }))
                )
                .catch(() => [] as DashboardObligation[])
            )
          ),
        ]);

        if (!active) return;
        setRisksList(riskResults.flat());
        setObligationsList(obligationResults.flat());
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load portfolio data. Verify that the backend API is running."
        );
        setContractsList([]);
        setRisksList([]);
        setObligationsList([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const totalCount = contractsList.length;
  const activeCount = contractsList.filter((c) => c.status === "active").length;
  const highRiskContracts = contractsList.filter((c) => c.riskLevel === "critical" || c.riskLevel === "high");

  const overdueCount = obligationsList.filter((o) => o.isOverdue || o.status === "overdue").length;
  const dueWithin30Count = obligationsList.filter(
    (o) => o.status !== "completed" && o.daysUntilDue !== null && o.daysUntilDue >= 0 && o.daysUntilDue <= 30
  ).length;

  const upcomingRenewals = contractsList
    .filter((c) => c.status === "active" && c.renewalDate)
    .sort((a, b) => new Date(a.renewalDate!).getTime() - new Date(b.renewalDate!).getTime())
    .slice(0, 4);

  const recentContracts = [...contractsList]
    .sort((a, b) => {
      const ta = a.lastUpdated === "—" ? 0 : new Date(a.lastUpdated).getTime();
      const tb = b.lastUpdated === "—" ? 0 : new Date(b.lastUpdated).getTime();
      return tb - ta;
    })
    .slice(0, 5);

  const severityOrder: Record<RiskLevel, number> = { critical: 0, high: 1, medium: 2, low: 3, none: 4 };
  const topRisks = [...risksList]
    .sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity])
    .slice(0, 4);

  const priorityObligations = obligationsList
    .filter((o) => o.status === "overdue" || o.status === "due_soon" || o.status === "pending")
    .slice(0, 4);

  const riskDist = {
    critical: risksList.filter((r) => r.severity === "critical").length,
    high: risksList.filter((r) => r.severity === "high").length,
    medium: risksList.filter((r) => r.severity === "medium").length,
    low: risksList.filter((r) => r.severity === "low").length,
  };
  const totalRiskSignals = risksList.length;

  function daysTill(dateStr: string | null) {
    if (!dateStr) return "—";
    const parsed = new Date(dateStr).getTime();
    if (Number.isNaN(parsed)) return "—";
    const diff = Math.ceil((parsed - Date.now()) / 86400000);
    if (diff < 0) return "Expired";
    if (diff === 0) return "Today";
    return `${diff}d`;
  }

  return (
    <div className="p-6 max-w-screen-xl mx-auto">
      {/* Page header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Contract Intelligence Overview</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Active portfolio monitoring & deterministic risk intelligence
          </p>
        </div>
        <button
          onClick={() => navigate("/contracts/upload")}
          className="flex items-center gap-2 px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded hover:bg-[#16304f] transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M7 1v8M4 4l3-3 3 3M2 10v2a1 1 0 001 1h8a1 1 0 001-1v-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Upload Contract
        </button>
      </div>

      {error && (
        <div className="mb-6 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard
          label="Total Contracts"
          value={loading ? "…" : String(totalCount)}
          secondary={loading ? "Loading…" : `${activeCount} currently active`}
          accent="blue"
          icon={
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M9 1H3a1 1 0 00-1 1v12a1 1 0 001 1h10a1 1 0 001-1V6L9 1z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
              <path d="M9 1v5h5" stroke="currentColor" strokeWidth="1.5"/>
            </svg>
          }
        />
        <KpiCard
          label="Tracked Obligations"
          value={loading ? "…" : String(obligationsList.length)}
          secondary={
            loading
              ? "Loading…"
              : overdueCount > 0
              ? `${overdueCount} overdue · ${dueWithin30Count} due in 30d`
              : `${dueWithin30Count} due within 30 days`
          }
          accent="green"
          icon={
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="1" y="1" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.5"/>
              <path d="M5 8l2 2 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          }
        />
        <KpiCard
          label="High Risk Contracts"
          value={loading ? "…" : String(highRiskContracts.length)}
          secondary={loading ? "Loading…" : `${totalRiskSignals} total rule signals`}
          accent="red"
          icon={
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 1L1 13h14L8 1z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
              <path d="M8 6v3M8 11v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          }
        />
        <KpiCard
          label="Upcoming Renewals"
          value={loading ? "…" : String(upcomingRenewals.length)}
          secondary="Active contracts with expiry dates"
          accent="amber"
          icon={
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/>
              <path d="M8 4v4l3 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          }
        />
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left column (2/3) */}
        <div className="lg:col-span-2 space-y-4">
          {/* Recent Contracts */}
          <div className="bg-white border border-[var(--border)] rounded-lg p-5">
            <SectionHeader title="Recent Contracts" action="View All" onAction={() => navigate("/contracts")} />
            {loading ? (
              <div className="py-10 text-center text-xs text-slate-400">Loading contracts...</div>
            ) : recentContracts.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No contracts in your library yet.{" "}
                <button
                  onClick={() => navigate("/contracts/upload")}
                  className="text-[var(--accent)] font-medium underline ml-1"
                >
                  Upload your first contract
                </button>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    <th className="text-left text-xs font-medium text-slate-400 pb-2">CONTRACT</th>
                    <th className="text-left text-xs font-medium text-slate-400 pb-2">VENDOR</th>
                    <th className="text-left text-xs font-medium text-slate-400 pb-2">STATUS</th>
                    <th className="text-left text-xs font-medium text-slate-400 pb-2">RISK</th>
                    <th className="text-left text-xs font-medium text-slate-400 pb-2">EXPIRY</th>
                  </tr>
                </thead>
                <tbody>
                  {recentContracts.map((c) => (
                    <tr
                      key={c.id}
                      className="border-b border-[var(--border)] last:border-0 hover:bg-slate-50 cursor-pointer transition-colors"
                      onClick={() => navigate(`/contracts/${c.id}`)}
                    >
                      <td className="py-2.5 font-medium text-slate-900 text-xs truncate max-w-xs">{c.name}</td>
                      <td className="py-2.5 text-xs text-slate-600">{c.vendor}</td>
                      <td className="py-2.5">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="py-2.5">
                        <RiskBadge level={c.riskLevel} size="sm" />
                      </td>
                      <td className="py-2.5 text-xs font-mono text-slate-500">{c.renewalDate || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Critical & High Risk Alerts */}
          <div className="bg-white border border-[var(--border)] rounded-lg p-5">
            <SectionHeader title="Risk Signals" action="View All" onAction={() => navigate("/risks")} />
            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading risk signals...</div>
            ) : topRisks.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No deterministic risk signals detected for your contracts yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {topRisks.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-start gap-3 p-3 rounded-lg border border-[var(--border)] hover:bg-slate-50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/contracts/${r.contractId}`)}
                  >
                    <div
                      className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                        r.severity === "critical"
                          ? "bg-red-500"
                          : r.severity === "high"
                          ? "bg-orange-500"
                          : r.severity === "medium"
                          ? "bg-amber-500"
                          : "bg-green-500"
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-semibold text-slate-900 truncate">{r.contractName}</span>
                        <RiskBadge level={r.severity} size="sm" />
                        <span className="text-[11px] text-slate-400 ml-auto font-mono capitalize">{r.category}</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-snug">{r.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column (1/3) */}
        <div className="space-y-4">
          {/* Risk Signal Distribution */}
          <div className="bg-white border border-[var(--border)] rounded-lg p-5">
            <SectionHeader title="Risk Distribution" action="Monitor" onAction={() => navigate("/risks")} />
            {totalRiskSignals === 0 ? (
              <p className="text-xs text-slate-400 py-2">No risk signals evaluated yet.</p>
            ) : (
              <div className="space-y-2.5">
                {[
                  { label: "Critical", count: riskDist.critical, bar: "bg-red-500" },
                  { label: "High", count: riskDist.high, bar: "bg-orange-500" },
                  { label: "Medium", count: riskDist.medium, bar: "bg-amber-500" },
                  { label: "Low", count: riskDist.low, bar: "bg-green-500" },
                ].map((row) => (
                  <div key={row.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600 font-medium">{row.label}</span>
                      <span className="font-mono text-slate-500">{row.count}</span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${row.bar} rounded-full transition-all`}
                        style={{ width: `${(row.count / totalRiskSignals) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Renewals */}
          <div className="bg-white border border-[var(--border)] rounded-lg p-5">
            <SectionHeader title="Upcoming Renewals" action="View All" onAction={() => navigate("/contracts")} />
            {upcomingRenewals.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No active contracts with expiration dates.</p>
            ) : (
              <div className="space-y-3">
                {upcomingRenewals.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between py-1.5 border-b border-[var(--border)] last:border-0 hover:bg-slate-50 px-1 rounded cursor-pointer transition-colors"
                    onClick={() => navigate(`/contracts/${c.id}`)}
                  >
                    <div className="min-w-0 flex-1 mr-2">
                      <div className="text-xs font-medium text-slate-900 truncate">{c.name}</div>
                      <div className="text-[11px] text-slate-400">{c.vendor}</div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className="text-xs font-mono font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        {daysTill(c.renewalDate)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Obligations Due Soon */}
          <div className="bg-white border border-[var(--border)] rounded-lg p-5">
            <SectionHeader title="Active Obligations" action="View All" onAction={() => navigate("/obligations")} />
            {priorityObligations.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No pending or overdue obligations.</p>
            ) : (
              <div className="space-y-2.5">
                {priorityObligations.map((o) => (
                  <div
                    key={o.id}
                    className="p-2.5 rounded border border-[var(--border)] hover:bg-slate-50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/contracts/${o.contractId}`)}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-slate-800 truncate">{o.vendor}</span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase ${
                          o.status === "overdue"
                            ? "bg-red-50 text-red-700"
                            : o.status === "due_soon"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {o.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-snug">{o.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
