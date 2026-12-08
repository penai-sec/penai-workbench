import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  dashed = true,
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  dashed?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center",
        dashed && "rounded-md border border-dashed border-line-strong",
        className,
      )}
    >
      {Icon && <Icon className="mb-1 size-6 text-ink-3" strokeWidth={1.5} />}
      <p className="text-[13px] font-medium text-ink-2">{title}</p>
      {description && <p className="max-w-sm text-xs leading-relaxed text-ink-3">{description}</p>}
      {action && <div className="mt-2.5">{action}</div>}
    </div>
  );
}
