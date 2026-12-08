import type React from "react";

// 视图模式：因果拓扑图 | 复盘故事线
export type ViewMode = "graph" | "timeline";

export type Selection =
  | { kind: "objective"; id: number }
  | { kind: "capability"; id: number }
  | { kind: "transition"; id: number };

export type GraphNodeKind =
  | "entry"
  | "stage"
  | "capability"
  | "vulnerability"
  | "verification"
  | "objective"
  | "swimlane";

export interface StagePreconditionItem {
  label: string;
  capabilityType: string;
  fromStageIndex?: number;
  capabilityId?: number | null;
}

export interface NodeDetailData {
  kind: GraphNodeKind;
  title: string;
  subtitle?: string;
  badge?: { label: string; tone: "success" | "warn" | "danger" | "accent" | "idle" | "active" };
  statusLabel?: string;
  attributes?: { label: string; value: React.ReactNode; isCode?: boolean }[];
  payload?: Record<string, unknown> | null;
  scope?: Record<string, unknown> | null;
  evidenceId?: number | null;
  caseId?: number | null;
  brokenReason?: string | null;
  assetId?: number | null;
  hostId?: string | null;
  hostLabel?: string | null;
  ipAddresses?: string[];
  networks?: string[];
  routeSessionId?: number | null;
  actionTimestamp?: string | null;
  outputCapability?: string;
  outputCapabilityType?: string;
  preconditions?: StagePreconditionItem[];
}

export type GraphNodeData = {
  kind: GraphNodeKind;
  eyebrow: string;
  title: string;
  meta?: string;
  tag?: string;
  severity?: string;
  state?: "success" | "active" | "danger" | "idle";
  stepIndex?: number;
  caseId?: number;
  hostId?: string | null;
  assetId?: number | null;
  hostLabel?: string | null;
  networks?: string[];
  routeSessionId?: number | null;
  outputCapabilityType?: string;
  outputCapability?: string;
  preconditionCount?: number;
  laneNodeCount?: number;
  laneSubtitle?: string;
  popover?: React.ReactNode;
  selection?: Selection;
  detail?: NodeDetailData;
  onSelect: (selection: Selection, detail?: NodeDetailData) => void;
};

export interface CausalEdgeData {
  label?: string;
  routeSessionId?: number | null;
  broken?: boolean;
  dashed?: boolean;
  highlighted?: boolean;
}

// 结构化攻击链推进阶段
export interface ChainStage {
  stepIndex: number;
  id: string;
  transitionId: number;
  caseId: number;
  title: string;
  severity: string;
  proven: boolean;
  proofState: string;
  outputCapability: string;
  outputCapabilityType: string;
  violatedInvariant?: string;
  directEffect?: string;
  triggerAction?: Record<string, unknown>;
  preconditions: string[];
  preconditionItems: StagePreconditionItem[];
  status: "COMPLETED" | "BROKEN" | "PENDING";
  brokenReason?: string | null;
  assetId?: number | null;
  hostId?: string | null;
  hostLabel?: string | null;
  ipAddresses?: string[];
  networks?: string[];
  routeSessionId?: number | null;
  actionTimestamp?: string | null;
}

export const STATUS_META: Record<
  string,
  { label: string; state: "success" | "active" | "danger" }
> = {
  ACHIEVED: { label: "已达成", state: "success" },
  OPEN: { label: "推进中", state: "active" },
  INVALIDATED: { label: "已失效", state: "danger" },
};
