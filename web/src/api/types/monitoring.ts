export type NdayDetectMode =
  | "NUCLEI_ID"
  | "NUCLEI_TEMPLATE"
  | "CVE_ONLY"
  | "GITHUB_POC"
  | "POC_SCRIPT";

export type NdayAutomationLevel = "MATCH_ONLY" | "SEMI_AUTO" | "FULL_AUTO";

export type NdayProbeStatus =
  | "PENDING"
  | "PROBING"
  | "OBSERVED"
  | "NOT_DETECTED"
  | "INCONCLUSIVE"
  | "ERROR"
  | "CANCELLED"
  | "REPRODUCED"
  | "CONFIRMED"
  | "REFUTED";

export interface VulnSignature {
  revision: number;
  execution_policy: { automatic_scan?: boolean; automatic_verification?: boolean };
  can_manage: boolean;
  id: number;
  name: string;
  project_id?: number | null;
  cve_id?: string | null;
  severity: string;
  description?: string | null;
  product: string;
  vendor?: string | null;
  cpe?: string | null;
  version_constraint?: string | null;
  extra_signals: Record<string, unknown>;
  detect_mode: NdayDetectMode;
  nuclei_template_id?: string | null;
  template_body?: string | null;
  poc_ref?: string | null;
  poc_kind?: string | null;
  run_spec: Record<string, unknown>;
  automation_level: NdayAutomationLevel;
  enabled: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface VulnSignatureMatch {
  target?: string;
  probe_work_id: number | null;
  probe_run_id: number | null;
  case_id: number | null;
  case_proof_state: string | null;
  error: string | null;
  matched_revision: number;
  currently_matches: boolean;
  needs_retest?: boolean;
  id: number;
  signature_id: number;
  project_id: number;
  asset_id: number;
  asset_value?: string | null;
  web_origin_id?: number | null;
  hostname?: string | null;
  matched_product?: string | null;
  matched_version?: string | null;
  version_match: string;
  match_confidence: number;
  detection_source?: string | null;
  probe_status: NdayProbeStatus;
  probe_task_id?: number | null;
  finding_id?: number | null;
  created_at?: string | null;
  probed_at?: string | null;
}

export interface CvePrefill {
  cve_id: string;
  found: boolean;
  product?: string;
  vendor?: string | null;
  cpe?: string | null;
  version_constraint?: string | null;
  severity?: string;
  description?: string | null;
  cvss?: number | null;
}
