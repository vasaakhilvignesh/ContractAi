/**
 * ContractIQ — Audit Log Page
 *
 * Displays tenant-scoped, immutable audit events from the backend GET /audit API.
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { auditApi } from "../api/services";
import type { AuditEventResponse } from "../api/types";
import { ApiError } from "../api/client";

export default function Audit() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [events, setEvents] = useState<AuditEventResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      auditApi
        .list({ search: search.trim() || undefined, limit: 100 })
        .then((res) => {
          if (!active) return;
          setEvents(res.items || []);
          setTotal(res.total || 0);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load audit log events from backend."
          );
          setEvents([]);
          setTotal(0);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search]);

  return (
    <div className="p-6 max-w-screen-xl mx-auto flex flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Audit Log</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Immutable, tenant-scoped audit trail of contract activity ({total} recorded events)
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="bg-white border border-[var(--border)] rounded-lg p-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by actor, event type, or entity..."
          className="w-full max-w-md px-3.5 py-2 text-sm border border-[var(--border)] rounded-md focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent outline-none transition-all"
        />
      </div>

      <div className="bg-white border border-[var(--border)] rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="py-16 text-center text-slate-400 flex flex-col items-center gap-2">
            <div className="w-6 h-6 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs">Loading audit events...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <p className="text-sm font-medium text-slate-600">No audit events recorded yet</p>
            <p className="text-xs text-slate-400 mt-1">
              {search.trim()
                ? "No events match your current search filter."
                : "Audit log records associated with your account and contracts will appear here automatically."}
            </p>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-[var(--border)] text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Event Type</th>
                <th className="px-5 py-3">Entity / Contract</th>
                <th className="px-5 py-3">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {events.map((event) => (
                <tr key={event.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-5 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                    {new Date(event.created_at).toLocaleString()}
                  </td>
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900 text-xs">{event.actor}</div>
                  </td>
                  <td className="px-5 py-3">
                    <span className="px-2 py-0.5 text-xs font-mono font-medium rounded bg-slate-100 text-slate-700">
                      {event.event_type}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-slate-700 font-mono text-xs">
                    {event.contract_id ? (
                      <button
                        onClick={() => navigate(`/contracts/${event.contract_id}`)}
                        className="text-[var(--accent)] hover:underline"
                      >
                        {event.entity_type || "contract"} · {event.contract_id.slice(0, 8)}…
                      </button>
                    ) : (
                      <span>
                        {event.entity_type || "—"}
                        {event.entity_id ? ` · ${event.entity_id.slice(0, 8)}…` : ""}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-400">
                    {event.ip_address || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
