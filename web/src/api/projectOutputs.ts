import api from './client';
import type { ResultRef } from './results';
export interface OutputExecution {
  id: number; name: string; created_at: string; completed_at?: string | null; method?: string;
  runs: { cycle: number; goal: string; completed_at?: string | null; has_snapshot: boolean }[];
  report: { title?: string; executive_summary?: string; generated_at: string; ref: ResultRef } | null;
}
export interface ProjectOutputsPage {
  items: { target: string; executions: OutputExecution[] }[]; total: number; page: number; page_size: number;
  without_outputs: number; report_restricted: boolean;
}
export const getProjectOutputs = async (projectId: number, page = 1, signal?: AbortSignal) =>
  (await api.get<ProjectOutputsPage>(`/api/copilot/projects/${projectId}/outputs`, { params: { page, page_size: 12 }, signal })).data;
