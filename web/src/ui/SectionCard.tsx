import type { ReactNode } from "react";
import { cn } from "./cn";

export function SectionCard({
  title,
  extra,
  padded = true,
  className,
  children,
}: {
  title?: ReactNode;
  extra?: ReactNode;
  padded?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("rounded-md border border-line bg-surface shadow-card", className)}>
      {(title || extra) && (
        <div className="flex items-center gap-3 border-b border-line px-3.5 py-2.5">
          <h2 className="text-[13px] font-medium text-ink">{title}</h2>
          {extra && <div className="ml-auto">{extra}</div>}
        </div>
      )}
      <div className={cn(padded && "p-3.5")}>{children}</div>
    </section>
  );
}
