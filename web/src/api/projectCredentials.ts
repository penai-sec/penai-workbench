import api from "./client";

export interface ProjectCredential {
  id: number; project_id: number; name: string; credential_type: string; environment: string;
  status: string; username?: string | null; applicability_note?: string | null; created_at?: string; updated_at?: string;
  discovered_by?: { task_id: number; task_name?: string | null } | null;
  is_changed?: boolean;
}
export const getProjectCredentials = async (projectId: number, signal?: AbortSignal) =>
  (await api.get<ProjectCredential[]>(`/api/copilot/projects/${projectId}/credential-inventory`, { signal })).data;
