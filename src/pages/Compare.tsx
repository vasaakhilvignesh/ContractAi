import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { contractsApi, comparisonApi } from "../api/services";
import type { ContractResponse, ContractComparisonResponse } from "../api/types";
import { RiskBadge } from "../components/ui/Badge";
import { ApiError } from "../api/client";


export default function Compare() {
  const navigate = useNavigate();
  const [availableContracts, setAvailableContracts] = useState<ContractResponse[]>([]);
  const [loadingContracts, setLoadingContracts] = useState(true);
  const [contractsError, setContractsError] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showOnlyDiff, setShowOnlyDiff] = useState(false);
  const [comparisonResult, setComparisonResult] = useState<ContractComparisonResponse | null>(null);
  const [loadingComparison, setLoadingComparison] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  useEffect(() => {
    setLoadingContracts(true);
    setContractsError(null);
    contractsApi
      .list({ limit: 50 })
      .then((res) => {
        const items = res.items || [];
        setAvailableContracts(items);
        if (items.length >= 2) {
          setSelectedIds([items[0].id, items[1].id]);
        } else {
          setSelectedIds([]);
        }
      })
      .catch((err) => {
        setContractsError(err instanceof ApiError ? err.message : "Failed to load contracts from library.");
        setAvailableContracts([]);
        setSelectedIds([]);
      })
      .finally(() => {
        setLoadingContracts(false);
      });
  }, []);

  useEffect(() => {
    if (selectedIds.length < 2) {
      setComparisonResult(null);
      setCompareError(null);
      return;
    }

    setLoadingComparison(true);
    setCompareError(null);
    comparisonApi
      .compare({ contract_ids: selectedIds })
      .then((res) => {
        setComparisonResult(res);
      })
      .catch((err) => {
        setComparisonResult(null);
        setCompareError(err instanceof ApiError ? err.message : "Failed to generate comparison. Ensure selected contracts are processed.");
      })
      .finally(() => {
        setLoadingComparison(false);
      });
  }, [selectedIds]);

  function toggleContract(id: string) {
    if (selectedIds.includes(id)) {
      setSelectedIds((prev) => prev.filter((i) => i !== id));
    } else {
      if (selectedIds.length < 10) {
        setSelectedIds((prev) => [...prev, id]);
      }
    }
  }

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Contract Comparison</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Compare contract terms, identify deterministic variance, and inspect evidence
          </p>
        </div>
        <button
          onClick={() => navigate("/contracts")}
          className="px-3 py-1.5 text-xs font-medium border border-[var(--border)] rounded text-slate-600 hover:bg-slate-50 transition-colors"
        >
          Contract Library
        </button>
      </div>

      {/* Contract Selection Box */}
      <div className="bg-white border border-[var(--border)] rounded-lg p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Select Contracts to Compare (2–10)
            </p>
            <span className="text-xs font-medium text-slate-400">
              ({selectedIds.length} of {availableContracts.length} selected)
            </span>
          </div>
          {selectedIds.length > 0 && (
            <button
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-500 hover:text-slate-800 underline"
            >
              Clear selection
            </button>
          )}
        </div>

        {loadingContracts ? (
          <div className="py-6 text-center text-xs text-slate-400">Loading contracts...</div>
        ) : contractsError ? (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded text-xs">
            {contractsError}
          </div>
        ) : availableContracts.length === 0 ? (
          <div className="p-4 bg-slate-50 rounded text-center text-xs text-slate-500">
            No contracts found in library.{" "}
            <button
              onClick={() => navigate("/contracts")}
              className="text-[var(--accent)] font-medium underline ml-1"
            >
              Upload contracts
            </button>{" "}
            to enable comparison.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {availableContracts.map((c) => {
              const isSelected = selectedIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => toggleContract(c.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    isSelected
                      ? "bg-[var(--primary)] text-white border-[var(--primary)] shadow-sm"
                      : "bg-white text-slate-600 border-[var(--border)] hover:border-slate-400"
                  }`}
                >
                  {isSelected && (
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path
                        d="M2 5l2 2.5L8 2.5"
                        stroke="white"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                  <span>{c.vendor || c.title}</span>
                  <RiskBadge
                    level={
                      ["critical", "high", "medium", "low", "none"].includes((c.risk_level || "").toLowerCase())
                        ? (c.risk_level?.toLowerCase() as any)
                        : "none"
                    }
                    size="sm"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Comparison Area */}
      {selectedIds.length === 0 ? (
        <div className="bg-white border border-[var(--border)] rounded-lg p-12 text-center text-slate-400">
          <svg className="w-10 h-10 mx-auto text-slate-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p className="font-medium text-slate-600">No contracts selected</p>
          <p className="text-xs text-slate-400 mt-1">
            Select at least 2 contracts (up to 10) from the list above to generate a side-by-side comparison matrix.
          </p>
        </div>
      ) : selectedIds.length === 1 ? (
        <div className="bg-white border border-[var(--border)] rounded-lg p-12 text-center text-slate-400">
          <svg className="w-10 h-10 mx-auto text-slate-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="font-medium text-slate-600">1 contract selected</p>
          <p className="text-xs text-slate-400 mt-1">
            Please select at least 1 more contract from your library above to compare terms, obligations, and risk differences.
          </p>
        </div>
      ) : compareError ? (
        <div className="bg-white border border-red-200 rounded-lg p-8 text-center text-red-600">
          <p className="font-medium">Comparison Error</p>
          <p className="text-xs text-red-500 mt-1">{compareError}</p>
        </div>
      ) : (
        <>
          {/* Controls */}
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showOnlyDiff}
                onChange={(e) => setShowOnlyDiff(e.target.checked)}
                className="rounded border-[var(--border)]"
              />
              <span>Show differences only</span>
            </label>
            {comparisonResult && (
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>
                  <strong className="text-slate-800">{comparisonResult.different_fields_count}</strong> differences found
                </span>
                <span>•</span>
                <span>
                  <strong className="text-slate-800">{comparisonResult.fields.length}</strong> total categories
                </span>
              </div>
            )}
          </div>

          {/* Comparison Matrix Table */}
          <div className="bg-white border border-[var(--border)] rounded-lg overflow-x-auto shadow-sm">
            {loadingComparison ? (
              <div className="py-16 text-center text-slate-400 flex flex-col items-center gap-2">
                <div className="w-6 h-6 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
                <p className="text-xs">Evaluating cross-contract variance across {selectedIds.length} contracts...</p>
              </div>
            ) : comparisonResult && comparisonResult.fields.length > 0 ? (
              <table className="w-full text-sm">
                <thead className="border-b border-[var(--border)] bg-slate-50">
                  <tr>
                    <th className="text-left text-xs font-medium text-slate-400 px-4 py-3 w-56">FIELD / CATEGORY</th>
                    {comparisonResult.contracts.map((c) => (
                      <th key={c.contract_id} className="text-left px-4 py-3 min-w-[200px]">
                        <div>
                          <button
                            className="text-xs font-semibold text-slate-900 hover:text-[var(--accent)] transition-colors text-left"
                            onClick={() => navigate(`/contracts/${c.contract_id}`)}
                          >
                            {c.title || c.vendor || "Contract"}
                          </button>
                          {c.vendor && c.title && c.title !== c.vendor && (
                            <p className="text-[10px] text-slate-400 truncate">{c.vendor}</p>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparisonResult.fields
                    .filter((row) => !showOnlyDiff || row.is_different)
                    .map((row) => (
                      <tr
                        key={row.field_name}
                        className={`border-b border-[var(--border)] last:border-0 ${
                          row.is_different ? "bg-amber-50/20" : "opacity-75"
                        }`}
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-slate-700">{row.display_label}</span>
                            {row.is_different && (
                              <span
                                className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0"
                                title="Values differ between contracts"
                              />
                            )}
                          </div>
                          {row.difference_type && row.is_different && (
                            <span className="text-[10px] text-amber-600 block mt-0.5 capitalize">
                              {row.difference_type.replace(/_/g, " ")}
                            </span>
                          )}
                        </td>
                        {comparisonResult.contracts.map((c) => {
                          const valObj = row.values[c.contract_id];
                          const formatted = valObj?.formatted_value || "—";
                          return (
                            <td key={c.contract_id} className="px-4 py-3 align-top text-xs text-slate-700">
                              <p className="leading-relaxed whitespace-pre-line">{formatted}</p>
                              {valObj?.confidence_tier && (
                                <span className="text-[9px] text-slate-400 uppercase tracking-wider block mt-1">
                                  {valObj.confidence_tier}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                </tbody>
              </table>
            ) : comparisonResult ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No comparison fields extracted for these contracts yet.
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
