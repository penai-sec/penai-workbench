import api from "./client";
import type { StatusTone } from "../ui";

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" | "EXPIRED";
export interface OperationApproval {
  id: number;
  task_id: number | null;
  project_id: number | null;
  agent_id: number | null;
  action_ledger_id: number | null;
  tool: string;
  summary: string | null;
  arguments?: Record<string, unknown>;
  risk: { category: string; reason: string; source: string; matched_rules?: { id: string; command: string }[] };
  context_snapshot: { project_name?: string; task_name?: string; target?: string };
  status: ApprovalStatus;
  decided_by: number | null;
  decision_note: string | null;
  consumed_at: string | null;
  created_at: string;
  decided_at: string | null;
  expires_at: string;
  can_decide: boolean;
}
export interface ApprovalList {
  items: OperationApproval[];
  total: number;
  counts: Partial<Record<ApprovalStatus, number>>;
}
export interface ApprovalPolicy { project_id: number; project_name: string; enabled: boolean; can_manage?: boolean }
export interface ApprovalPolicies { items: ApprovalPolicy[]; platform_enabled: boolean }
export interface ApprovalCommandRule { id: string; command: string; enabled: boolean }
export interface ApprovalPlatformSettings { enabled: boolean; rules: ApprovalCommandRule[]; version: number }
export const approvalStatuses: Record<ApprovalStatus, { label: string; tone: StatusTone }> = {
  PENDING: { label: "待审批", tone: "wait" },
  APPROVED: { label: "已批准", tone: "ok" },
  REJECTED: { label: "已拒绝", tone: "fail" },
  CANCELLED: { label: "已取消", tone: "idle" },
  EXPIRED: { label: "已过期", tone: "idle" },
};
export const riskLabels: Record<string, string> = {
  GETSHELL: "建立执行入口", DATA_EXFIL: "批量数据导出", DESTRUCTIVE: "破坏性操作", UNKNOWN: "风险待确认", MANUAL_RULE: "管理员指定审批",
};
export const approvalsApi = {
  list: async (params: { status?: ApprovalStatus; project_id?: number; limit: number; offset: number }, signal?: AbortSignal) =>
    (await api.get<ApprovalList>("/api/operation-approvals", { params, signal })).data,
  detail: async (id: number, signal?: AbortSignal) => (await api.get<OperationApproval>(`/api/operation-approvals/${id}`, { signal })).data,
  decide: async (id: number, decision: "APPROVED" | "REJECTED", note: string) =>
    (await api.post<OperationApproval>(`/api/operation-approvals/${id}/decision`, { decision, note })).data,
  policies: async (ctx?: AbortSignal | { signal?: AbortSignal }) => {
    const signal = ctx && "aborted" in ctx ? ctx : ctx?.signal;
    return (await api.get<ApprovalPolicies>("/api/operation-approvals/policies", { signal })).data;
  },
  updatePolicy: async (id: number, enabled: boolean) => api.put(`/api/operation-approvals/policies/${id}`, { enabled }),
  settings: async (ctx?: AbortSignal | { signal?: AbortSignal }) => {
    const signal = ctx && "aborted" in ctx ? ctx : ctx?.signal;
    return (await api.get<ApprovalPlatformSettings>("/api/operation-approvals/settings", { signal })).data;
  },
  updateSettings: async (settings: ApprovalPlatformSettings) =>
    (await api.put<ApprovalPlatformSettings>("/api/operation-approvals/settings", settings)).data,
};

export type InterventionStatus = "PENDING" | "RESOLVED" | "CANCELLED";

export interface HumanInterventionItem {
  id: number;
  project_id?: number | null;
  task_id: number;
  intent_id?: number | null;
  kind: string;
  prompt: string;
  target_url?: string | null;
  evidence?: Record<string, unknown>;
  status: InterventionStatus | string;
  created_at: string;
  resolved_at?: string | null;
}

export interface InterventionResolvePayload {
  answer?: string;
  otp?: string;
  decision?: string;
  credential_id?: number;
  session_cookie?: string;
  bearer_token?: string;
  cancel?: boolean;
}

export const interventionsApi = {
  listGlobal: async (params: { project_id?: number; status?: string; limit?: number } = {}, signal?: AbortSignal) =>
    (await api.get<HumanInterventionItem[]>("/api/interventions", { params, signal })).data,
  listByTask: async (taskId: number, status?: string, signal?: AbortSignal) =>
    (await api.get<HumanInterventionItem[]>(`/api/tasks/${taskId}/interventions`, { params: status ? { status } : {}, signal })).data,
  resolve: async (requestId: number, payload: InterventionResolvePayload) =>
    (await api.post<{ intervention_id: number; status: string; task_id: number; resumed_intent_id?: number | null }>(
      `/api/interventions/${requestId}/resolve`,
      payload,
    )).data,
};
