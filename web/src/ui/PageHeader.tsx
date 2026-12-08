import type { ReactNode } from "react";
import { cn } from "./cn";

export function PageHeader({
  title,
  description,
  actions,
  filters,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  filters?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0 flex-1 sm:min-w-48">
        <h1 className="text-lg font-semibold tracking-[-0.015em] text-ink sm:text-[19px]">{title}</h1>
        {description && <p className="mt-0.5 text-xs text-ink-3">{description}</p>}
      </div>
      {(filters || actions) && (
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 sm:ml-auto sm:justify-end" data-page-header-controls>
          {filters}
          {actions}
        </div>
      )}
    </div>
  );
}
