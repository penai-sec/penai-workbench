import { useSearchParams } from "react-router-dom";
import { Activity, Fingerprint, Network, Server, Waypoints } from "lucide-react";
import { cn } from "../ui/cn";

interface BaseEntityBadgeProps {
  id: number | string;
  label?: string;
  className?: string;
}

/**
 * 跨面板实体联动徽章组件：在日志、流量、漏洞、图谱面板之间一键跳转到对应页签。
 */
export function ActionEntityLink({ id, label, className }: BaseEntityBadgeProps) {
  const [, setSearchParams] = useSearchParams();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", "process");
          next.set("process_view", "trace");
          return next;
        });
      }}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded border border-line bg-hover px-1.5 py-0.5 font-mono text-[11px] text-ink-2 transition-colors hover:border-accent/40 hover:text-accent",
        className,
      )}
      title={`查看关联动作 #${id}`}
    >
      <Activity className="size-3 shrink-0" />
      {label ?? `Action #${id}`}
    </button>
  );
}

export function AssetEntityLink({ id, label, className }: BaseEntityBadgeProps) {
  const [, setSearchParams] = useSearchParams();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", "topology");
          return next;
        });
      }}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded border border-line bg-hover px-1.5 py-0.5 font-mono text-[11px] text-ink-2 transition-colors hover:border-accent/40 hover:text-accent",
        className,
      )}
      title={`查看资产 #${id} 拓扑`}
    >
      <Server className="size-3 shrink-0" />
      {label ?? `Asset #${id}`}
    </button>
  );
}

export function RouteEntityLink({ id, label, className }: BaseEntityBadgeProps) {
  const [, setSearchParams] = useSearchParams();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", "topology");
          return next;
        });
      }}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded border border-accent/25 bg-accent-soft px-1.5 py-0.5 font-mono text-[11px] text-accent transition-colors hover:border-accent",
        className,
      )}
      title={`查看隧道路由 #${id}`}
    >
      <Waypoints className="size-3 shrink-0" />
      {label ?? `隧道 #${id}`}
    </button>
  );
}

export function FindingEntityLink({ id, label, className }: BaseEntityBadgeProps) {
  const [, setSearchParams] = useSearchParams();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", "findings");
          return next;
        });
      }}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded border border-warn/30 bg-warn/10 px-1.5 py-0.5 font-mono text-[11px] text-warn transition-colors hover:border-warn",
        className,
      )}
      title={`定位发现 #${id}`}
    >
      <Fingerprint className="size-3 shrink-0" />
      {label ?? `Finding #${id}`}
    </button>
  );
}

export function TrafficEntityLink({ id, label, className }: BaseEntityBadgeProps) {
  const [, setSearchParams] = useSearchParams();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", "traffic");
          return next;
        });
      }}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded border border-line bg-hover px-1.5 py-0.5 font-mono text-[11px] text-ink-2 transition-colors hover:border-accent/40 hover:text-accent",
        className,
      )}
      title={`查看流量记录 #${id}`}
    >
      <Network className="size-3 shrink-0" />
      {label ?? `Traffic #${id}`}
    </button>
  );
}
