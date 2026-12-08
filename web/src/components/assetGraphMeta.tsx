import React from "react";
import {
  Cloud,
  Crosshair,
  Database,
  DoorOpen,
  Globe,
  Network,
  RadioTower,
  Server,
  Terminal,
} from "lucide-react";
import type {
  AssetGraphNode,
  GraphNodeService,
  GraphRelationEdge as AssetRelationEdge,
} from "../api/types";

export interface HumanRelationMeta {
  verb: string;
  category: "network" | "trust" | "infra";
  directionLabel: string;
  badgeColor: string;
  badgeBg: string;
  explanation: string;
}

export const HUMAN_RELATION_DICT: Record<string, HumanRelationMeta> = {
  ACCESS_ENDPOINT: {
    verb: "访问入口 →",
    category: "infra",
    directionLabel: "已验证服务入口",
    badgeColor: "#0d9488",
    badgeBg: "rgba(13,148,136,0.1)",
    explanation: "该服务入口已通过来源侧执行证据关联到主机；入口地址和主机网络接口分别记录",
  },
  NETWORK_OBSERVED: {
    verb: "历史连接",
    category: "network",
    directionLabel: "历史已证实连接",
    badgeColor: "#64748b",
    badgeBg: "rgba(100, 116, 139, 0.1)",
    explanation: "保留过去成功连接的访问路径，不代表该隧道仍在运行或目标当前可达",
  },
  NETWORK_INFERRED: {
    verb: "同网段推断",
    category: "network",
    directionLabel: "同网段连通推断",
    badgeColor: "#94a3b8",
    badgeBg: "rgba(148, 163, 184, 0.12)",
    explanation: "基于同子网接口归属的连通推断，尚无显式路由连接回执",
  },
  NETWORK_REACHABLE: {
    verb: "活跃可达",
    category: "network",
    directionLabel: "当前活跃连接",
    badgeColor: "#2563eb",
    badgeBg: "rgba(37, 99, 235, 0.1)",
    explanation: "来源主机通过当前活跃路由成功连接目标服务；隧道编号表示所经代理路径",
  },
  PIVOT_HOST: {
    verb: "跳板隧道",
    category: "network",
    directionLabel: "隧道跳板触达",
    badgeColor: "#0284c7",
    badgeBg: "rgba(2, 132, 199, 0.12)",
    explanation: "源主机已被作为突破立足点，可经由隧道/端口转发直接触达目标内网段",
  },
  CREDENTIAL_REUSE: {
    verb: "凭据复用 →",
    category: "trust",
    directionLabel: "凭据同样有效",
    badgeColor: "#e11d48",
    badgeBg: "rgba(225, 29, 72, 0.1)",
    explanation: "在源主机上捕获的账号密码、SSH 密钥或哈希，可在目标主机成功鉴权接管",
  },
  SSRF_REACHABLE: {
    verb: "SSRF触达 →",
    category: "network",
    directionLabel: "服务端内网请求",
    badgeColor: "#ea580c",
    badgeBg: "rgba(234, 88, 12, 0.1)",
    explanation: "从源主机的服务端漏洞可向目标主机发起内部网络请求",
  },
  RESOLVES_TO: {
    verb: "解析为 IP →",
    category: "infra",
    directionLabel: "DNS 解析归属",
    badgeColor: "#475569",
    badgeBg: "rgba(71, 85, 105, 0.1)",
    explanation: "源域名资产经 DNS A/CNAME 解析后映射到该目标 IP 地址",
  },
  API_BACKEND: {
    verb: "调用 API →",
    category: "network",
    directionLabel: "后端接口调用",
    badgeColor: "#0d9488",
    badgeBg: "rgba(13, 148, 136, 0.1)",
    explanation: "源前端页面或业务微服务把目标主机作为后端业务 API 接口调用",
  },
  AUTH_DELEGATION: {
    verb: "委托认证 →",
    category: "trust",
    directionLabel: "SSO 联合登录",
    badgeColor: "#9333ea",
    badgeBg: "rgba(147, 51, 234, 0.1)",
    explanation: "源站点将用户认证与登录委托给目标统一身份鉴权系统 (SSO/OAuth)",
  },
  REDIRECT_FLOW: {
    verb: "重定向流转 →",
    category: "network",
    directionLabel: "URL 跨站跳转",
    badgeColor: "#d97706",
    badgeBg: "rgba(217, 119, 6, 0.1)",
    explanation: "源与目标之间存在重定向跳转、OAuth 回调或参数传递关系",
  },
  SHARED_SESSION: {
    verb: "会话共享 →",
    category: "trust",
    directionLabel: "共享 Cookie 态",
    badgeColor: "#db2777",
    badgeBg: "rgba(219, 39, 119, 0.1)",
    explanation: "源与目标同属同一父域或单点登录域，共享会话凭据与 Cookie 作用域",
  },
  TRUST_TOKEN: {
    verb: "互信令牌 →",
    category: "trust",
    directionLabel: "共享签名密钥",
    badgeColor: "#e11d48",
    badgeBg: "rgba(225, 29, 72, 0.1)",
    explanation: "源与目标信任同一 JWT 签名公钥、API 令牌或共享 HMAC 凭据",
  },
  RESOURCE_INCLUSION: {
    verb: "加载资源 →",
    category: "network",
    directionLabel: "引入外部脚本",
    badgeColor: "#0891b2",
    badgeBg: "rgba(8, 145, 178, 0.1)",
    explanation: "源页面通过 script、iframe 或 SDK 直接嵌入并执行来自目标的资源",
  },
  CORS_TRUST: {
    verb: "CORS 信任 →",
    category: "trust",
    directionLabel: "跨域放行",
    badgeColor: "#4f46e5",
    badgeBg: "rgba(79, 70, 229, 0.1)",
    explanation: "目标接口的 Access-Control-Allow-Origin 白名单策略明确信任源域",
  },
  SHARED_INFRA: {
    verb: "同基础设施",
    category: "infra",
    directionLabel: "同反代/网关",
    badgeColor: "#64748b",
    badgeBg: "rgba(100, 116, 139, 0.1)",
    explanation: "两端资产共享同一反向代理、WAF 网关、CDN 边缘或物理主机",
  },
  SAME_TECH_STACK: {
    verb: "同技术栈",
    category: "infra",
    directionLabel: "共享框架组件",
    badgeColor: "#64748b",
    badgeBg: "rgba(100, 116, 139, 0.1)",
    explanation: "两端资产采用相同的后端框架与基础组件，存在同源漏洞联想可能",
  },
};

export function getRelationMeta(relationType: string): HumanRelationMeta {
  return (
    HUMAN_RELATION_DICT[relationType] ?? {
      verb: relationType,
      category: "infra",
      directionLabel: "关联连接",
      badgeColor: "#64748b",
      badgeBg: "rgba(100, 116, 139, 0.1)",
      explanation: "两端资产存在拓扑关联关系",
    }
  );
}

export const NODE_ROLE_META: Record<
  string,
  { label: string; title: string; color: string; bg: string; icon: React.ReactNode }
> = {
  ENTRY: {
    label: "入口",
    title: "执行记录的原始评估目标所对应的入口",
    color: "#e11d48",
    bg: "rgba(225, 29, 72, 0.14)",
    icon: <DoorOpen className="size-2.5" />,
  },
  FOOTHOLD: {
    label: "立足点",
    title: "已验证并取得可执行能力的受控立足点",
    color: "#7c3aed",
    bg: "rgba(124,58,237,0.12)",
    icon: <Terminal className="size-2.5" />,
  },
  PIVOT: {
    label: "跳板",
    title: "隧道跳板机：至少一条隧道会话以它为出口",
    color: "#0284c7",
    bg: "rgba(2, 132, 199, 0.14)",
    icon: <RadioTower className="size-2.5" />,
  },
  MULTI_HOMED: {
    label: "多网卡",
    title: "横跨多个网络接口网段，具备跨网段桥接潜力",
    color: "#0d9488",
    bg: "rgba(13, 148, 136, 0.12)",
    icon: <Network className="size-2.5" />,
  },
  TARGET: {
    label: "目标",
    title: "终局渗透目标资产",
    color: "#dc2626",
    bg: "rgba(220, 38, 38, 0.14)",
    icon: <Crosshair className="size-2.5" />,
  },
};

export function nodeRoleBadges(roles: string[] | undefined) {
  const order = ["TARGET", "ENTRY", "FOOTHOLD", "PIVOT", "MULTI_HOMED"];
  const unique = Array.from(new Set(roles ?? [])).filter((r) => Boolean(NODE_ROLE_META[r]));
  unique.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return unique.map((r) => ({ key: r, ...NODE_ROLE_META[r] }));
}

export interface TunnelStyle {
  stroke: string;
  bg: string;
  border: string;
  text: string;
  name: string;
}

export const TUNNEL_PALETTE: TunnelStyle[] = [
  { stroke: "#0284c7", bg: "rgba(2, 132, 199, 0.12)", border: "#0284c7", text: "#0369a1", name: "天青蓝" },
  { stroke: "#059669", bg: "rgba(5, 150, 105, 0.12)", border: "#059669", text: "#047857", name: "翠绿" },
  { stroke: "#7c3aed", bg: "rgba(124, 58, 237, 0.12)", border: "#7c3aed", text: "#6d28d9", name: "紫罗兰" },
  { stroke: "#d97706", bg: "rgba(217, 119, 6, 0.12)", border: "#d97706", text: "#b45309", name: "琥珀橙" },
  { stroke: "#0d9488", bg: "rgba(13, 148, 136, 0.12)", border: "#0d9488", text: "#0f766e", name: "松石绿" },
  { stroke: "#db2777", bg: "rgba(219, 39, 119, 0.12)", border: "#db2777", text: "#be185d", name: "洋红" },
  { stroke: "#4f46e5", bg: "rgba(79, 70, 229, 0.12)", border: "#4f46e5", text: "#4338ca", name: "靛蓝" },
  { stroke: "#ea580c", bg: "rgba(234, 88, 12, 0.12)", border: "#ea580c", text: "#c2410c", name: "橙红" },
];

export interface EdgeTunnelInfo {
  isTunnel: boolean;
  tunnelKey?: string;
  sessionId?: number;
  protocol?: string;
  label?: string;
  jumpHost?: string;
}

export function getTunnelInfo(edge: AssetRelationEdge): EdgeTunnelInfo {
  const ev = (edge.evidence ?? {}) as Record<string, unknown>;
  const rawSessionId = ev.route_session_id;
  const sessionId =
    rawSessionId !== undefined && rawSessionId !== null ? Number(rawSessionId) : undefined;
  const routeType = String(ev.route_type ?? "").trim();
  const jumpHost = ev.jump_host ? String(ev.jump_host) : undefined;
  const isTargetAccess = Boolean(ev.is_target_access);
  const isCarrier = Boolean(ev.is_tunnel_carrier);

  if (edge.relation_type === "PORT_FORWARD" || isCarrier) {
    let proto = "端口转发";
    if (routeType.includes("SOCKS5")) proto = "SOCKS5";
    else if (routeType.includes("SSH")) proto = "SSH转发";

    let label = "端口转发";
    if (sessionId !== undefined && !Number.isNaN(sessionId)) {
      label = `隧道 #${sessionId}`;
    }
    return {
      isTunnel: true,
      tunnelKey: sessionId !== undefined ? `session-${sessionId}` : `pivot-${edge.source}->${edge.target}`,
      sessionId,
      protocol: proto,
      label,
      jumpHost,
    };
  }

  if (isTargetAccess && sessionId !== undefined) {
    return {
      isTunnel: true,
      tunnelKey: `session-${sessionId}`,
      sessionId,
      protocol: routeType.includes("SOCKS5") ? "SOCKS5" : "隧道",
      label: `经隧道 #${sessionId}`,
      jumpHost,
    };
  }

  if (sessionId !== undefined && !Number.isNaN(sessionId)) {
    let proto = "隧道";
    if (routeType.includes("SOCKS5")) proto = "SOCKS5";
    else if (routeType.includes("SSH")) proto = "SSH转发";
    else if (routeType.includes("PORT")) proto = "端口转发";
    return {
      isTunnel: true,
      tunnelKey: `session-${sessionId}`,
      sessionId,
      protocol: proto,
      label: `隧道 #${sessionId}`,
      jumpHost,
    };
  }

  return { isTunnel: false };
}

export function resolveEdgeMeta(edge: AssetRelationEdge): HumanRelationMeta {
  const ev = (edge.evidence ?? {}) as Record<string, unknown>;
  if (ev.is_tunnel_carrier === true) {
    return HUMAN_RELATION_DICT.PIVOT_HOST;
  }
  if (ev.is_inferred === true || ev.topology_source === "SUBNET_INFERRED") {
    return HUMAN_RELATION_DICT.NETWORK_INFERRED;
  }
  return getRelationMeta(edge.relation_type);
}

export function edgeLabel(
  edge: AssetRelationEdge,
  meta: HumanRelationMeta,
  isPivot: boolean,
): string {
  const ev = (edge.evidence ?? {}) as Record<string, unknown>;
  if (isPivot) {
    const sid = ev.route_session_id;
    return sid != null ? `跳板隧道 #${sid}` : "跳板隧道";
  }
  if (ev.is_inferred === true || ev.topology_source === "SUBNET_INFERRED") {
    return "同网段推断";
  }
  if (edge.relation_type === "NETWORK_OBSERVED") {
    const sid = ev.route_session_id;
    if (sid != null && ev.topology_source === "CONFIRMED_ROUTE_CONNECTION") {
      return `历史隧道 #${sid}`;
    }
    return "历史连接";
  }
  if (edge.relation_type === "NETWORK_REACHABLE") {
    const svc = typeof ev.services === "string" ? ev.services.split(",")[0]?.trim() : "";
    return svc ? `活跃可达 · ${svc}` : "活跃可达";
  }
  return meta.verb;
}

export function serviceChipLabel(s: GraphNodeService): string {
  const app = String(s.application_protocol ?? "").trim().toLowerCase();
  return app ? `${s.port}·${app}` : `${s.port}`;
}

export function extractSubnetInfo(asset?: AssetGraphNode): string | null {
  return asset?.networks?.[0] ?? null;
}

export function getAssetTypeBadge(assetType: string) {
  const t = assetType.toUpperCase();
  const entityLabels: Record<string, string> = {
    HOST: "已验证主机",
    ADDRESS: "未确认地址",
    GATEWAY: "路由下一跳",
    ACCESS_ENDPOINT: "访问端点",
  };
  if (entityLabels[t]) {
    return {
      label: entityLabels[t],
      icon: <Network className="size-3" />,
      color: "text-slate-600 dark:text-slate-400",
      bg: "bg-slate-500/10",
      border: "border-slate-500/30",
    };
  }
  if (["DOMAIN", "ROOT_DOMAIN", "SUBDOMAIN"].includes(t)) {
    return {
      label: "域名",
      icon: <Globe className="size-3" />,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-500/10 dark:bg-blue-500/20",
      border: "border-blue-500/30",
    };
  }
  if (["IP", "CIDR"].includes(t)) {
    return {
      label: "主机 IP",
      icon: <Network className="size-3" />,
      color: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-500/10 dark:bg-purple-500/20",
      border: "border-purple-500/30",
    };
  }
  if (["URL", "WEB_APP"].includes(t)) {
    return {
      label: "Web 应用",
      icon: <Cloud className="size-3" />,
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500/10 dark:bg-emerald-500/20",
      border: "border-emerald-500/30",
    };
  }
  if (["API"].includes(t)) {
    return {
      label: "API 服务",
      icon: <Server className="size-3" />,
      color: "text-cyan-600 dark:text-cyan-400",
      bg: "bg-cyan-500/10 dark:bg-cyan-500/20",
      border: "border-cyan-500/30",
    };
  }
  return {
    label: assetType,
    icon: <Database className="size-3" />,
    color: "text-slate-600 dark:text-slate-400",
    bg: "bg-slate-500/10 dark:bg-slate-500/20",
    border: "border-slate-500/30",
  };
}

const ROUTE_TYPE_LABELS: Record<string, string> = {
  CAPABILITY_REVERSE_SOCKS5: "反向 SOCKS5 隧道",
  SSH_DYNAMIC_SOCKS5: "SSH 动态 SOCKS5",
  SSH_LOCAL_FORWARD: "SSH 本地转发",
  SSH_REMOTE_FORWARD: "SSH 远程转发",
  CAPABILITY_PORT_FORWARD: "端口转发",
  PORT_FORWARD: "端口转发",
};

export function formatRouteType(routeType?: string | null): string {
  const raw = String(routeType ?? "").trim();
  if (!raw) return "未知隧道";
  return ROUTE_TYPE_LABELS[raw] ?? raw;
}
