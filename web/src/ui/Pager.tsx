import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "./cn";

const pagerBtn =
  "inline-flex h-6 min-w-6 items-center justify-center rounded-sm px-1.5 text-ink-2 tabular-nums transition-colors hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-40";

function pageWindow(page: number, totalPages: number): (number | "…")[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const wanted = new Set([1, totalPages, page - 1, page, page + 1]);
  const list = [...wanted].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  let prev = 0;
  for (const p of list) {
    if (p - prev > 1) out.push("…");
    out.push(p);
    prev = p;
  }
  return out;
}

export function Pager({
  page,
  pageSize,
  total,
  onPageChange,
  pageSizeOptions,
  onPageSizeChange,
  className,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  pageSizeOptions?: number[];
  onPageSizeChange?: (pageSize: number) => void;
  className?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= 0) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-2 px-3.5 py-2.5 text-xs text-ink-3", className)}>
      <span className="mr-auto tabular-nums">
        共 {total} 条 · 每页 {pageSize} 条
      </span>
      {pageSizeOptions && pageSizeOptions.length > 0 && onPageSizeChange && (
        <select
          aria-label="每页条数"
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="h-6 rounded-sm border border-line bg-surface px-1.5 text-xs text-ink-2 outline-none focus:border-accent"
        >
          {pageSizeOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt} 条/页
            </option>
          ))}
        </select>
      )}
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={pagerBtn}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="上一页"
        >
          <ChevronLeft className="size-3.5" />
        </button>
        {pageWindow(page, totalPages).map((p, i) =>
          p === "…" ? (
            <span key={`ellipsis-${i}`} className="px-1">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              aria-pressed={p === page}
              className={cn(
                pagerBtn,
                p === page &&
                  "bg-accent-soft font-medium text-accent hover:bg-accent-soft hover:text-accent",
              )}
              onClick={() => onPageChange(p)}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          className={pagerBtn}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="下一页"
        >
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
