import { cn } from "./cn";

// 漏洞严重度徽标:大小写不敏感,未知值原样灰显。
const SEVERITY_MAP: Record<string, { label: string; cls: string }> = {
  CRITICAL: { label: "严重", cls: "bg-sev-critical/13 text-sev-critical" },
  HIGH: { label: "高危", cls: "bg-sev-high/12 text-sev-high" },
  MEDIUM: { label: "中危", cls: "bg-sev-medium/13 text-sev-medium" },
  LOW: { label: "低危", cls: "bg-sev-low/12 text-sev-low" },
  INFO: { label: "信息", cls: "bg-accent-soft text-accent" },
};

export type Severity = keyof typeof SEVERITY_MAP;

export function SeverityBadge({
  severity,
  provisional = false,
  className,
}: {
  severity: string;
  provisional?: boolean;
  className?: string;
}) {
  const mapped = SEVERITY_MAP[severity?.toUpperCase?.() ?? ""];
  const provisionalTitle = provisional ? "尚未完成独立影响证明，严重度为暂定评估" : undefined;
  if (!mapped) {
    return (
      <span
        title={provisionalTitle}
        className={cn("inline-flex items-center whitespace-nowrap rounded-full bg-idle/10 px-2.5 py-0.5 text-[11.5px] font-medium text-ink-3", className)}
      >
        {provisional ? `${severity} · 暂定` : severity}
      </span>
    );
  }
  return (
    <span
      title={provisionalTitle}
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-medium",
        mapped.cls,
        provisional && "opacity-85 ring-1 ring-inset ring-current/30",
        className,
      )}
    >
      {provisional ? `${mapped.label} · 暂定` : mapped.label}
    </span>
  );
}
