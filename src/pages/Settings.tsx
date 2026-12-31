import { useAuth } from "../context/AuthContext";

export default function Settings() {
  const { user } = useAuth();

  return (
    <div className="p-6 max-w-screen-lg mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Account Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          View your profile details, workspace access, and platform connection status
        </p>
      </div>

      <div className="space-y-6">
        {/* User Profile Card */}
        <div className="bg-white border border-[var(--border)] rounded-lg p-6 shadow-sm">
          <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
            <div className="w-14 h-14 rounded-full bg-[var(--accent)] text-white text-xl font-bold flex items-center justify-center flex-shrink-0">
              {user?.full_name ? user.full_name[0].toUpperCase() : user?.email ? user.email[0].toUpperCase() : "U"}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {user?.full_name || "ContractIQ User"}
              </h2>
              <p className="text-sm text-slate-500">{user?.email || "—"}</p>
              <span className="inline-block mt-1 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-[var(--accent)] border border-blue-100">
                {user?.role || "user"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">
                Full Name
              </label>
              <div className="text-slate-800 font-medium">
                {user?.full_name || "Not specified"}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">
                Email Address
              </label>
              <div className="text-slate-800 font-medium font-mono text-xs">
                {user?.email || "—"}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">
                Organization
              </label>
              <div className="text-slate-800 font-medium">
                {user?.organization || "ContractIQ Workspace"}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">
                Member Since
              </label>
              <div className="text-slate-800 font-medium font-mono text-xs">
                {user?.created_at ? new Date(user.created_at).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "—"}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">
                Account Status
              </label>
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${user?.is_active ? "bg-green-500" : "bg-slate-400"}`} />
                <span className="text-slate-800 font-medium capitalize">
                  {user?.is_active ? "Active" : "Inactive"}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">
                User ID
              </label>
              <div className="text-slate-600 font-mono text-xs truncate" title={user?.id}>
                {user?.id || "—"}
              </div>
            </div>
          </div>
        </div>

        {/* Security & Access Notice */}
        <div className="bg-white border border-[var(--border)] rounded-lg p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Access & Permissions</h3>
          <p className="text-xs text-slate-600 leading-relaxed mb-4">
            Your account is authenticated via standard cryptographic JSON Web Tokens (JWT). Access to contracts, extracted clauses, obligations, risk signals, and AI Analyst queries is deterministically scoped to contracts in your account.
          </p>
          <div className="bg-slate-50 border border-slate-200 rounded p-3 text-xs text-slate-600 flex items-center justify-between">
            <span className="font-medium text-slate-700">Contract Scope Isolation</span>
            <span className="text-green-700 font-semibold flex items-center gap-1">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2.5 6l2.5 2.5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Enforced
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
