import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export interface BreadcrumbItem {
  label: ReactNode;
  to?: string;
}

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="面包屑" className="flex min-w-0 items-center gap-1 text-xs text-ink-3">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <span key={index} className="flex min-w-0 items-center gap-1">
            {index > 0 && <ChevronRight className="size-3 shrink-0 opacity-60" />}
            {item.to && !isLast ? (
              <Link to={item.to} className="truncate rounded-sm transition-colors hover:text-ink">
                {item.label}
              </Link>
            ) : (
              <span className={isLast ? "truncate font-medium text-ink-2" : "truncate"}>{item.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
