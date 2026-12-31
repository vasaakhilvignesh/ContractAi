/**
 * ContractIQ — Service Endpoints Implementation
 */

import { apiRequest, tokenStorage, API_BASE_URL } from "./client";
import type {
  UserResponse,
  TokenResponse,
  ContractResponse,
  ContractListResponse,
  ContractCreate,
  ContractUploadResponse,
  AnalystQueryResponse,
  ContractComparisonResponse,
  ObligationQueryResponse,
  RiskSignalListResponse,
  ContractClauseListResponse,
  ContractFactListResponse,
  ContractChunkListResponse,
  AuditEventListResponse,
} from "./types";

export const authApi = {
  register: (data: { email: string; password: string; full_name?: string; organization?: string }) =>
    apiRequest<UserResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  login: (data: { email: string; password: string }) =>
    apiRequest<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getMe: () => apiRequest<UserResponse>("/auth/me"),
};

export const contractsApi = {
  list: (params?: { offset?: number; limit?: number; status?: string; vendor?: string; risk_level?: string }) => {
    const query = new URLSearchParams();
    if (params?.offset !== undefined) query.set("offset", String(params.offset));
    if (params?.limit !== undefined) query.set("limit", String(params.limit));
    if (params?.status) query.set("status", params.status);
    if (params?.vendor) query.set("vendor", params.vendor);
    if (params?.risk_level) query.set("risk_level", params.risk_level);
    const queryString = query.toString();
    return apiRequest<ContractListResponse>(`/contracts${queryString ? `?${queryString}` : ""}`);
  },

  get: (contractId: string) => apiRequest<ContractResponse>(`/contracts/${contractId}`),

  create: (data: ContractCreate) =>
    apiRequest<ContractResponse>("/contracts", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  update: (contractId: string, data: Partial<ContractCreate>) =>
    apiRequest<ContractResponse>(`/contracts/${contractId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  delete: (contractId: string) =>
    apiRequest<void>(`/contracts/${contractId}`, {
      method: "DELETE",
    }),

  uploadPdf: (contractId: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest<ContractUploadResponse>(`/contracts/${contractId}/upload`, {
      method: "POST",
      body: formData,
    });
  },

  getPdfBlob: async (contractId: string): Promise<Blob> => {
    const token = tokenStorage.get();
    const headers: Record<string, string> = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_BASE_URL}/contracts/${contractId}/pdf`, { headers });
    if (!res.ok) {
      throw new Error(`Failed to load contract PDF (${res.status})`);
    }
    return res.blob();
  },

  extractText: (contractId: string) =>
    apiRequest<any>(`/contracts/${contractId}/extract`, {
      method: "POST",
    }),

  chunk: (contractId: string) =>
    apiRequest<any>(`/contracts/${contractId}/chunk`, {
      method: "POST",
    }),

  embed: (contractId: string) =>
    apiRequest<any>(`/contracts/${contractId}/embed`, {
      method: "POST",
    }),

  extractClauses: (contractId: string) =>
    apiRequest<any>(`/contracts/${contractId}/clauses/extract`, {
      method: "POST",
    }),

  extractObligations: (contractId: string) =>
    apiRequest<any>(`/contracts/${contractId}/obligations/extract`, {
      method: "POST",
    }),

  extractFacts: (contractId: string) =>
    apiRequest<any>(`/contracts/${contractId}/facts/extract`, {
      method: "POST",
    }),

  evaluateRisks: (contractId: string) =>
    apiRequest<any>(`/contracts/${contractId}/risks/evaluate`, {
      method: "POST",
    }),

  getRisks: (contractId: string) =>
    apiRequest<RiskSignalListResponse>(`/contracts/${contractId}/risks`),

  getClauses: (contractId: string, clauseType?: string) => {
    const query = clauseType ? `?clause_type=${encodeURIComponent(clauseType)}` : "";
    return apiRequest<ContractClauseListResponse>(`/contracts/${contractId}/clauses${query}`);
  },

  getFacts: (contractId: string, factKey?: string) => {
    const query = factKey ? `?fact_key=${encodeURIComponent(factKey)}` : "";
    return apiRequest<ContractFactListResponse>(`/contracts/${contractId}/facts${query}`);
  },

  getChunks: (contractId: string, params?: { offset?: number; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.offset !== undefined) query.set("offset", String(params.offset));
    if (params?.limit !== undefined) query.set("limit", String(params.limit));
    const qs = query.toString();
    return apiRequest<ContractChunkListResponse>(`/contracts/${contractId}/chunks${qs ? `?${qs}` : ""}`);
  },

  getEvidence: (contractId: string) =>
    apiRequest<any>(`/contracts/${contractId}/evidence`),

  getEvidenceLineage: (contractId: string) =>
    apiRequest<any>(`/contracts/${contractId}/evidence/lineage`),
};

export const analystApi = {
  querySingle: (
    contractId: string,
    data: { query: string; top_k?: number; min_score_threshold?: number; include_debug?: boolean }
  ) =>
    apiRequest<AnalystQueryResponse>(`/analyst/contracts/${contractId}/query`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  queryCross: (
    data: { contract_ids: string[]; query: string; top_k_per_contract?: number; min_score_threshold?: number; include_debug?: boolean }
  ) =>
    apiRequest<AnalystQueryResponse>("/analyst/query/cross", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  query: (data: { contract_ids: string[]; query: string; top_k_per_contract?: number; min_score_threshold?: number; include_debug?: boolean }) => {
    if (data.contract_ids.length === 1) {
      return analystApi.querySingle(data.contract_ids[0], {
        query: data.query,
        top_k: data.top_k_per_contract,
        min_score_threshold: data.min_score_threshold,
        include_debug: data.include_debug,
      });
    }
    return analystApi.queryCross(data);
  },
};

export const comparisonApi = {
  compare: (data: { contract_ids: string[]; comparison_fields?: string[]; include_evidence?: boolean }) =>
    apiRequest<ContractComparisonResponse>("/contracts/compare", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

export const obligationsApi = {
  query: (contractId: string, params?: {
    responsible_party?: string;
    obligation_type?: string;
    status?: string;
    priority?: string;
    is_recurring?: boolean;
    is_overdue?: boolean;
    has_due_date?: boolean;
  }) => {
    const query = new URLSearchParams();
    if (params?.responsible_party) query.set("responsible_party", params.responsible_party);
    if (params?.obligation_type) query.set("obligation_type", params.obligation_type);
    if (params?.status) query.set("status", params.status);
    if (params?.priority) query.set("priority", params.priority);
    if (params?.is_recurring !== undefined) query.set("is_recurring", String(params.is_recurring));
    if (params?.is_overdue !== undefined) query.set("is_overdue", String(params.is_overdue));
    if (params?.has_due_date !== undefined) query.set("has_due_date", String(params.has_due_date));
    const queryString = query.toString();
    return apiRequest<ObligationQueryResponse>(`/contracts/${contractId}/obligations/query${queryString ? `?${queryString}` : ""}`);
  },

  getDetail: (contractId: string, obligationId: string) =>
    apiRequest<any>(`/contracts/${contractId}/obligations/${obligationId}`),
};

export const auditApi = {
  list: (params?: { event_type?: string; contract_id?: string; search?: string; limit?: number; offset?: number }) => {
    const query = new URLSearchParams();
    if (params?.event_type) query.set("event_type", params.event_type);
    if (params?.contract_id) query.set("contract_id", params.contract_id);
    if (params?.search) query.set("search", params.search);
    if (params?.limit !== undefined) query.set("limit", String(params.limit));
    if (params?.offset !== undefined) query.set("offset", String(params.offset));
    const qs = query.toString();
    return apiRequest<AuditEventListResponse>(`/audit${qs ? `?${qs}` : ""}`);
  },
};
