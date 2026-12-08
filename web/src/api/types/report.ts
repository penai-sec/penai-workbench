import type { DiscoveryStep, EvidenceDescription, VulnerabilityEvidenceReview } from "./vulnerability";

export interface ReportData {
  refresh_state?: { status: string; message?: string; next_retry_at?: string | null };
  task_id: number;
  title?: string;
  executive_summary?: string;
  severity_stats?: Record<string, number>;
  recommendations?: string;
  generated_at?: string;
  document?: ReportDocumentData | null;
  markdown?: string;
}

export interface ReportMeta {
  task_id: number;
  task_name: string;
  target: string;
  goal: string;
  task_status: string;
  started_at: string;
  completed_at: string;
  generated_at: string;
  test_window: string;
  objective_state: "ACHIEVED" | "PARTIAL" | "INVALIDATED" | "OPEN" | "UNREGISTERED" | string;
}

export interface ReportRemediation {
  priority: string;
  action: string;
  acceptance: string;
}

export interface FindingBrief {
  origin?: string;
  technical_details?: string;
  potential_impact?: string;
  risk_reason?: string;
  credentials?: {
    service: string;
    username: string;
    secret: string;
    source: string;
    validation: string;
    evidence_action_ids: number[];
    evidence_excerpt?: string;
    encoding?: "LITERAL" | "URL_ENCODED" | "BASE64";
    encoded_value?: string;
  }[];
  title: string;
  summary: string;
  surface: string;
  access: string;
  trigger: string;
  failure: string;
  result: string;
  root_cause_status: "CONFIRMED" | "INFERRED" | "UNKNOWN";
  impact: string;
  boundary: string;
  proofs: {
    question: string;
    test: string;
    observed: string;
    proves: string;
    evidence_action_ids: number[];
  }[];
  fixes: string[];
  retest: string[];
}

export interface VulnerabilityExplanation {
  brief?: FindingBrief | null;
  title?: string;
  conclusion: string;
  prerequisites?: string;
  root_cause: string;
  root_cause_status?: "CONFIRMED" | "INFERRED" | "UNKNOWN";
  observed_result: string;
  impact: string;
  boundaries?: string;
  remediation: string;
  acceptance?: string;
  remediation_available?: boolean;
  alternate_locations?: string[];
  evidence_action_ids?: number[];
  steps?: { action: string; observation: string; meaning: string; evidence_action_ids: number[] }[];
}

export interface ReportBrief {
  headline: string;
  executive_summary: string;
  outcome: string;
  objective_state: string;
  risks: { title: string; consequence: string; case_ids: number[]; stage_ordinals?: number[] }[];
  priorities: { action: string; reason: string; case_ids: number[]; stage_ordinals?: number[] }[];
}

export interface ReportChapter {
  id: string;
  title: string;
  body: string;
  group?: string;
  finding_id?: number;
  case_id?: number;
  editable?: string;
}

export interface ReportVulnerability {
  severity_rationale?: string;
  reported_severity?: string;
  alternate_locations?: string[];
  explanation?: VulnerabilityExplanation;
  display_no: string;
  finding_id: number | null;
  security_case_id: number | null;
  title: string;
  type: string;
  severity: string;
  exploitability: string;
  confidence: number;
  location: string;
  method?: string | null;
  parameter?: string | null;
  description: string;
  impact: string;
  remediation?: ReportRemediation | null;
  is_terminal: boolean;
  proof_state: string;
  discovery_steps: DiscoveryStep[];
  evidence_action_ids: number[];
  screenshot_refs: string[];
  evidence_review?: VulnerabilityEvidenceReview | null;
  created_at?: string | null;
  path_role?: "IN_PATH" | "OFF_PATH" | "NO_PATH" | "UNLINKED" | string;
  path_memberships?: {
    objective_id: number;
    objective_title: string;
    path_id: number;
    path_title: string;
    path_status: string;
    ordinal: number;
    step_count: number;
    role: "PREREQUISITE" | "PATH_END" | "TERMINAL" | string;
  }[];
}

export interface ReportScreenshot {
  presentation?: EvidenceDescription | null;
  media_url?: string;
  id: string;
  filename: string;
  mime_type: string;
  sha256: string;
  caption: string;
  evidence_capture_id?: number | null;
  capture_type:
    | "LIVE_BROWSER_SCREENSHOT"
    | "LIVE_TERMINAL_SCREENSHOT"
    | "URL_SCREENSHOT"
    | "HTTP_RESPONSE_RENDER"
    | "IMAGE_ARTIFACT"
    | "TERMINAL_OUTPUT_RENDER"
    | "ACTION_RECEIPT_RENDER";
  identity_context: string;
  page_url?: string | null;
  source_action_id?: number | null;
  evidence_artifact_id?: number | null;
  evidence_capture_ids?: number[];
  source_action_ids?: number[];
  related_finding_ids: number[];
  scope?: "finding" | "case" | "engagement";
  created_at?: string | null;
  page_title?: string | null;
  width?: number | null;
  height?: number | null;
  full_page?: boolean;
  page_index?: number | null;
  page_count?: number | null;
  page_set_sha256?: string | null;
}

export interface ReportBlockedItem {
  finding_id: number | null;
  severity: string;
  title: string;
  location: string;
  needed: string;
  blocked_kind: string;
}

export interface ReportPendingItem {
  finding_id: number | null;
  title: string;
  severity: string;
  proof_state: string;
  retry_action: string;
}

export interface TopologySummaryItem {
  pivot_host: string;
  route_type: string;
  reachable_targets: string[];
  session_count: number;
  status: string;
  representative_action_ids?: number[];
  capability_id?: number | null;
}

export interface CoverageMatrixItem {
  subject_key?: string;
  technique: string;
  state: string;
  complete?: boolean;
  reason?: string | null;
  evidence_action_ids?: number[];
}

export interface ReportAttackChain {
  achieved: boolean;
  chain_id?: number | null;
  chain_status?: string | null;
  evidence_coverage: Record<string, any>;
  reproduction_steps: string[];
  effective_pocs: {
    path?: string;
    code?: string;
    title?: string;
    target?: string;
    command?: string;
    result?: string;
  }[];
  narrative: string;
  terminal_finding_id?: number | null;
  multistage_steps?: Record<string, any>[];
}

export interface ReportDocumentData {
  engagement?: {
    mode: string;
    reason: string;
    stages: {
      ordinal: number;
      title: string;
      source: string;
      target: string;
      prerequisites: string;
      operation: string;
      result: string;
      enables: string;
      commands: string;
      evidence_action_ids: number[];
      depends_on: number[];
      credential_ids?: number[];
    }[];
  };
  engagement_evidence?: {
    receipts?: DiscoveryStep[];
    topology?: TopologySummaryItem[];
    assets?: {
      id: number;
      kind?: string;
      asset_type?: string;
      value?: string;
      display_value?: string;
    }[];
    routes?: Record<string, any>[];
    credentials?: Record<string, any>[];
  };
  reader_summary?: ReportBrief;
  chapters?: ReportChapter[];
  revision?: number;
  editorial?: Record<string, unknown>;
  quality_issues?: { code: string; item: string; message: string }[];
  meta: ReportMeta;
  title: string;
  schema_version: number;
  executive_summary: string;
  severity_stats: Record<string, number>;
  remediation_overview: string;
  screenshots: ReportScreenshot[];
  screenshot_gaps: string[];
  vulnerabilities: ReportVulnerability[];
  blocked: ReportBlockedItem[];
  pending_review: ReportPendingItem[];
  attack_chain: ReportAttackChain;
  objectives: Record<string, any>;
  objective_evidence?: Record<string, any>;
  coverage_missing: Record<string, string[]>;
  coverage_matrix?: Record<string, CoverageMatrixItem[]>;
}
