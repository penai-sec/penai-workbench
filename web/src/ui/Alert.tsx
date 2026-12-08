import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cn } from "./cn";

export type AlertTone = "info" | "warn" | "danger" | "ok";

const TONE_CLASSES: Record<AlertTone, string> = {
  info: "border-accent/30 bg-accent-soft text-ink-2 [&_svg]:text-accent",
  warn: "border-warn/30 bg-warn/10 text-ink-2 [&_svg]:text-warn",
  danger: "border-danger/30 bg-sev-critical/10 text-danger [&_svg]:text-danger",
  ok: "border-ok/30 bg-ok/10 text-ink-2 [&_svg]:text-ok",
};

const TONE_ICONS = {
  info: Info,
  warn: TriangleAlert,
  danger: AlertCircle,
  ok: CheckCircle2,
};

export interface AlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/** 语义化提示条组件。 */
export function Alert({
  tone = "info",
  title,
  children,
  actions,
  className,
}: AlertProps) {
  const Icon = TONE_ICONS[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-xs leading-relaxed",
        TONE_CLASSES[tone],
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <div className="mb-0.5 font-medium text-ink">{title}</div>}
        <div>{children}</div>
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}
