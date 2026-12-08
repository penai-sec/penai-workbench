export type GraphNodeId = number | string;

export interface Asset {
  id: number;
  project_id: number;
  asset_type: string;
  canonical_key: string;
  display_value: string;
  status: string;
  priority: number;
  confidence: number;
  source?: string | null;
  is_managed: boolean;
  tags?: string[] | null;
  metadata?: Record<string, any> | null;
  first_seen_at?: string | null;
  last_seen_at?: string | null;
  last_tested_at?: string | null;
  service_count: number;
  endpoint_count: number;
  finding_count: number;
  /** 该 IP 在路由表观测中被用作网关/下一跳（网络基础设施地址，非主机资产）。 */
  is_gateway?: boolean;
  last_discovered_by?: { task_id: number; task_name?: string | null; kind?: "ASSOCIATION" } | null;
  discovery_state?: string | null;
  latest_change?: { change_type: string; detected_at?: string | null } | null;
  discovered_by?: { task_id: number; task_name?: string | null; kind?: "ASSOCIATION" } | null;
}

export interface AssetServiceRec {
  id: number;
  protocol?: string;
  port?: number;
  product?: string | null;
  version?: string | null;
  status?: string;
  [key: string]: unknown;
}

export interface WebOriginRec {
  id: number;
  scheme?: string;
  hostname?: string;
  port?: number;
  status_code?: number | string;
  title?: string | null;
  [key: string]: unknown;
}

export interface AssetEndpointRec {
  id: number;
  method?: string;
  normalized_path?: string;
  content_type?: string;
  auth_requirement?: string;
  [key: string]: unknown;
}

export interface AssetFingerprintRec {
  id: number;
  engine?: string;
  product?: string;
  version?: string | null;
  cpe?: string | null;
  confidence?: number;
  [key: string]: unknown;
}

export interface AssetChangeRec {
  id: number;
  change_type?: string;
  risk_score?: number | null;
  status?: string;
  detected_at?: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  service_id?: number | null;
  web_origin_id?: number | null;
  endpoint_id?: number | null;
  [key: string]: unknown;
}

export interface AssetRelationEdge {
  id: number;
  source_asset_id: number;
  target_asset_id: number;
  relation_type: string;
  confidence?: number | null;
  direction?: string | null;
  evidence?: Record<string, any> | null;
  created_at?: string | null;
}

export interface AssetDetail extends Asset {
  services: AssetServiceRec[];
  web_origins: WebOriginRec[];
  endpoints: AssetEndpointRec[];
  fingerprints: AssetFingerprintRec[];
  observations: Array<Record<string, any>>;
  changes: AssetChangeRec[];
  scope_evaluations: Array<Record<string, any>>;
  relations: Array<AssetRelationEdge>;
  snapshots: Array<Record<string, any>>;
}

export interface GraphNodeService {
  port: number;
  transport_protocol?: string;
  application_protocol?: string | null;
  product?: string | null;
  version?: string | null;
  status?: string;
}

export interface WeightedPathStep {
  step_index?: number;
  kind: string;
  from_node?: string;
  to_node?: string;
  from_label?: string;
  to_label?: string;
  weight: number;
  asset_id?: number | null;
  route_session_id?: number | null;
  verification_state?: string | null;
  credential_ids?: number[];
  blocker?: string | null;
  action_hint?: string;
}

export interface WeightedPathBlocker {
  step_index?: number;
  kind: string;
  from?: string;
  to?: string;
  asset_id?: number | null;
  route_session_id?: number | null;
  hint?: string;
  detail?: string;
}

export interface WeightedAttackPathPlan {
  reachable: boolean;
  status?: "ACHIEVED" | "REACHABLE" | "BLOCKED" | "NO_OBJECTIVE";
  total_cost?: number | null;
  hop_count?: number;
  steps?: WeightedPathStep[];
  path_asset_ids?: number[];
  path_node_ids?: GraphNodeId[];
  next_unblock_asset_ids?: number[];
  blockers?: WeightedPathBlocker[];
  target_labels?: string[];
}

export interface GraphTunnel {
  id: number;
  route_type: string;
  provider?: string | null;
  endpoint_protocol?: string | null;
  status?: string;
  verification_state?: string | null;
  selector_verification?: Record<string, {
    state?: string;
    probe_failures?: number;
    verified_targets?: string[];
    failed_hosts?: string[];
    last_error?: string;
  }>;
  parent_route_id?: number | null;
  ttl_seconds?: number | null;
  expires_at?: string | null;
  jump_asset_id?: number | null;
  source_node_id?: GraphNodeId | null;
  target_node_ids?: GraphNodeId[];
  jump_host?: string | null;
  source_address?: string | null;
  source_host_id?: string | null;
  capability_id?: number | null;
  proxy?: string | null;
  bootstrap_via?: { route_session_id: number; action_id: number }[];
  relay_chain?: {
    capability_id: number;
    host?: string | null;
    port?: number | null;
    node_id?: GraphNodeId | null;
    display_value?: string | null;
  }[];
  target_asset_ids?: number[];
  reachable_targets?: string[];
  created_at?: string | null;
  last_used_at?: string | null;
  closed_at?: string | null;
}

export interface AssetGraphNode {
  id: GraphNodeId;
  kind?: "HOST" | "ADDRESS" | "INFRASTRUCTURE_ADDRESS" | "ACCESS_ENDPOINT";
  asset_ids?: number[];
  identity_status?: "VERIFIED" | "UNCONFIRMED";
  networks?: string[];
  interfaces?: Array<{ name: string; address: string; prefix_length: number; network: string; asset_id?: number | null }>;
  access_endpoints?: Array<{ url: string; port: number; service_id: number }>;
  routing_observations?: Array<{ host_id: GraphNodeId; interface_name: string; destination: string;
    is_default: boolean; observation_id: number }>;
  unattributed_connections?: Array<{ action_id: number; route_session_id: number; port?: number | null; target_node_id: GraphNodeId | null }>;
  display_value: string;
  asset_type: string;
  status: string;
  risk_score?: number | null;
  is_managed: boolean;
  dns_aliases?: string[];
  services?: GraphNodeService[];
  roles?: string[];
  privilege?: string;
  active_tunnel_count?: number;
  total_tunnel_count?: number;
  proven_vuln_count?: number;
  case_ids?: number[];
}

export interface GraphRelationEdge {
  id: GraphNodeId;
  source: GraphNodeId;
  target: GraphNodeId;
  relation_type: string;
  confidence?: number | null;
  evidence?: Record<string, any> | null;
}

export interface AssetGraphData {
  network_context?: Array<{ address: AssetGraphNode; connections: GraphRelationEdge[] }>;
  default_root_id?: GraphNodeId | null;
  entry_node_ids?: GraphNodeId[];
  nodes: AssetGraphNode[];
  edges: GraphRelationEdge[];
  tunnels?: GraphTunnel[];
  weighted_shortest_path?: WeightedAttackPathPlan | null;
  labels: Record<string, string>;
  summary?: { verified_hosts: number; address_records: number; unconfirmed_addresses: number; unattributed_connection_count?: number };
}
