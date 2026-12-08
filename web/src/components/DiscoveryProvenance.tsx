import { Link } from "react-router-dom";
import { StatusPill } from "../ui";

export interface DiscoveryLineage {
  discovered_by?: { task_id?: number; task_name?: string | null; kind?: "ASSOCIATION" | "MANUAL" } | null;
  last_discovered_by?: { task_id?: number; task_name?: string | null; kind?: "ASSOCIATION" | "MANUAL" } | null;
  discovery_state?: string | null;
}

const STATES: Record<string, { label: string; tone: "ok" | "wait" | "idle" }> = {
  NEW: { label: "新发现", tone: "ok" },
  CHANGED: { label: "有变化", tone: "wait" },
  UNCHANGED: { label: "再次发现 · 无变化", tone: "idle" },
};

function TaskLineageLink({ lineage, variant }: { lineage: NonNullable<DiscoveryLineage["discovered_by"]>; variant: "accent" | "muted" }) {
  if (lineage.kind === "MANUAL" || !lineage.task_id) {
    return <span className={`block w-full min-w-0 truncate ${variant === "accent" ? "text-ink-3" : "text-ink-3"}`}>运营手工登记</span>;
  }
  const label = variant === "accent"
    ? (lineage.kind === "ASSOCIATION" ? "关联执行" : "首次发现")
    : (lineage.kind === "ASSOCIATION" ? "最近关联" : "最近观测");
  return <Link to={`/tasks/${lineage.task_id}`} className={`block w-full min-w-0 truncate hover:underline ${variant === "accent" ? "text-accent" : "text-ink-2"}`} title={lineage.task_name ?? undefined}>
    {label} #{lineage.task_id}{lineage.task_name ? ` · ${lineage.task_name}` : ""}
  </Link>;
}

export default function DiscoveryProvenance({ value }: { value: DiscoveryLineage }) {
  const first = value.discovered_by;
  const latest = value.last_discovered_by;
  const state = value.discovery_state ? STATES[value.discovery_state] : undefined;
  return <div className="space-y-1 text-xs">
    {first ? <TaskLineageLink lineage={first} variant="accent" /> : <span className="block text-ink-3">未关联发现记录</span>}
    {latest && latest.task_id !== first?.task_id && <TaskLineageLink lineage={latest} variant="muted" />}
    {first?.kind === "ASSOCIATION" && <span className="block text-ink-3">发现来源未记录</span>}
    {state ? <StatusPill className="inventory-status" {...state} pulse={false} /> : <span className="block text-ink-3">暂无对比</span>}
  </div>;
}
