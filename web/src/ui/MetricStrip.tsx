import type { ReactNode } from "react";
import { cn } from "./cn";

export type MetricTone = "default" | "accent" | "ok" | "warn" | "danger";

const TONE_CLS: Record<MetricTone, string> = {
  default: "text-ink",
  accent: "text-accent",
  ok: "text-ok",
  warn: "text-warn",
  danger: "text-danger",
};

export interface MetricItem {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: MetricTone;
  /** 提供即变为可点击的筛选卡片 */
  onClick?: () => void;
  active?: boolean;
}

// 页头指标条:默认两列、md 起四列,页数不同用 className 覆盖(如 xl:grid-cols-7)。
export function MetricStrip({
  items,
  className,
  columns = "grid-cols-2 md:grid-cols-4",
}: {
  items: MetricItem[];
  className?: string;
  columns?: string;
}) {
  return (
    <div className={cn("grid gap-2.5", columns, className)}>
      {items.map((item) => {
        const body = (
          <>
            <div className={cn("text-[11.5px]", item.active ? "text-accent" : "text-ink-3")}>{item.label}</div>
            <div
              className={cn(
                "mt-0.5 text-[22px] font-semibold leading-tight tracking-[-0.02em] tabular-nums",
                TONE_CLS[item.tone ?? "default"],
              )}
            >
              {item.value}
              {item.hint && <small className="ml-1 text-xs font-medium text-ink-3">{item.hint}</small>}
            </div>
          </>
        );
        const cls = cn(
          "rounded-md border bg-surface px-3.5 py-3 shadow-card transition-colors",
          item.active ? "border-accent/50 ring-1 ring-accent/30" : "border-line",
          item.onClick && !item.active && "hover:border-line-strong",
        );
        return item.onClick ? (
          <button key={item.label} type="button" aria-pressed={item.active} onClick={item.onClick} className={cn(cls, "w-full cursor-pointer text-left")}>
            {body}
          </button>
        ) : (
          <div key={item.label} className={cls}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
