import api from './client';
import type { ResultRef, ResultSummary } from './results';
export interface AssessmentRound {
  id: number; object_id: number; project_id: number; name: string; version: string; object_name: string; environment: string;
  scope: { targets: string[]; asset_ids: number[]; version: string; environment: string }; baseline_id: number | null;
  created_at: string; closed_at: string | null;
}
export interface AssessmentDetail extends AssessmentRound {
  summary: ResultSummary; can_manage: boolean;
  tasks: { id: number; name: string; target: string; status: string; execution_profile?: string; created_at: string; has_snapshot?: boolean }[];
  comparison: { case_id: number; title: string; state: string; before: ResultRef | null; after: ResultRef | null }[];
}
export interface AssessmentObject {
  id: number; name: string; environment: string; targets: string[]; asset_ids: number[];
  latest: AssessmentDetail | null; rounds: AssessmentRound[];
}
export interface AssessmentPage { items: AssessmentObject[]; total: number; page: number; page_size: number; unassigned_task_count: number; }
export interface AssessmentCreate { name: string; environment: string; targets: string[]; asset_ids: number[]; round_name: string; version: string; }
export interface RoundCreate { object_id: number; name: string; version: string; baseline_id: number | null; }
const base = (projectId: number) => `/api/copilot/projects/${projectId}`;
export const getAssessments = async (projectId: number, page = 1, signal?: AbortSignal) => (await api.get<AssessmentPage>(`${base(projectId)}/assessments`, { params: { page, page_size: 20 }, signal })).data;
export const getAssessmentRounds = async (projectId: number, signal?: AbortSignal) => (await api.get<AssessmentRound[]>(`${base(projectId)}/assessment-rounds`, { signal })).data;
export const getAssessmentRound = async (projectId: number, roundId: number, signal?: AbortSignal) => (await api.get<AssessmentDetail>(`${base(projectId)}/assessment-rounds/${roundId}`, { signal })).data;
export const createAssessment = async (projectId: number, body: AssessmentCreate) => (await api.post<AssessmentRound>(`${base(projectId)}/assessments`, body)).data;
export const createAssessmentRound = async (projectId: number, body: RoundCreate) => (await api.post<AssessmentRound>(`${base(projectId)}/assessment-rounds`, body)).data;
export const closeAssessmentRound = async (projectId: number, roundId: number) => (await api.post<AssessmentRound>(`${base(projectId)}/assessment-rounds/${roundId}/close`)).data;
export const bindAssessmentExecution = async (projectId: number, roundId: number, taskId: number) => (await api.post(`${base(projectId)}/assessment-rounds/${roundId}/executions`, { task_id: taskId })).data;
export const reviewAssessmentCase = async (projectId: number, roundId: number, body: { task_id: number; case_id: number; verdict: 'PRESENT' | 'FIXED' | 'INCONCLUSIVE'; evidence_ids: number[]; reason: string }) => (await api.post<ResultRef>(`${base(projectId)}/assessment-rounds/${roundId}/reviews`, body)).data;
