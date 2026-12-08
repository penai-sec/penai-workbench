import { StatusPill } from "../../ui";

export type Skill = {
  id: number;
  name: string;
  description: string;
  status: string;
  active_revision_id?: number | null;
  active_version?: number | null;
  latest_version?: number | null;
  latest_source_type?: string | null;
  latest_validation_status?: string | null;
  revision_count: number;
  activation_count: number;
  proven_activation_count: number;
  latest_activation_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type Revision = {
  id: number;
  version: number;
  bundle_hash: string;
  manifest: Record<string, unknown>;
  source_type: string;
  source_task_id?: number | null;
  source_case_id?: number | null;
  validation_status: string;
  validation_report: { warnings?: Array<{ message?: string }>; errors?: unknown[] };
  published_at?: string | null;
  created_at?: string | null;
};

export type SkillDetail = Skill & {
  skill_markdown: string;
  instructions: string;
  files: Array<{ path: string; size: number; sha256: string }>;
  revisions: Revision[];
};

export type GenerationCase = {
  id: number;
  title: string;
  summary?: string | null;
  proof_state: string;
  severity?: string | null;
};

export type GenerationTask = {
  id: number;
  name: string;
  goal?: string | null;
  status: string;
  cases: GenerationCase[];
};

export type BuildJob = {
  id: number;
  status: string;
  source_case_id?: number | null;
  result_skill_id?: number | null;
  error?: string | null;
};

export type Evaluation = {
  id: number;
  revision_id: number;
  evaluator_type: string;
  status: string;
  score?: number | null;
  checks: unknown[];
  completed_at?: string | null;
};

export type Activation = {
  id: number;
  revision_id: number;
  task_id: number;
  agent_id: number;
  load_count: number;
  outcome: string;
  outcome_snapshot: Record<string, unknown>;
  last_loaded_at?: string | null;
};

const SKILL_STATUS_TONE: Record<string, { label: string; tone: "ok" | "run" | "wait" | "fail" | "idle" }> = {
  ACTIVE: { label: "已启用", tone: "ok" },
  DRAFT: { label: "草稿", tone: "wait" },
  DISABLED: { label: "已禁用", tone: "idle" },
  ARCHIVED: { label: "已归档", tone: "idle" },
};

const VALIDATION_TONE: Record<string, { label: string; tone: "ok" | "wait" | "fail" | "idle" }> = {
  PASSED: { label: "评测通过", tone: "ok" },
  PASSED_WITH_WARNINGS: { label: "通过(有告警)", tone: "wait" },
  FAILED: { label: "评测失败", tone: "fail" },
  PENDING: { label: "待评测", tone: "idle" },
};

export function skillPill(value: string) {
  const meta = SKILL_STATUS_TONE[value] ?? { label: value, tone: "idle" as const };
  return <StatusPill tone={meta.tone} label={meta.label} pulse={false} />;
}

export function validationPill(value?: string | null) {
  if (!value) return <span className="text-ink-3">—</span>;
  const meta = VALIDATION_TONE[value.toUpperCase()] ?? { label: value, tone: "idle" as const };
  return <StatusPill tone={meta.tone} label={meta.label} pulse={false} />;
}
