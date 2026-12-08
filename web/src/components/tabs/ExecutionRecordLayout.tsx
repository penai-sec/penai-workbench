import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { AlertCircle, Inbox, LoaderCircle } from "lucide-react";

export function RecordHeading({ title, description, count, tools }: { title: string; description: string; count: number; tools?: ReactNode }) {
  return <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
    <div className="min-w-0"><div className="flex items-center gap-3"><h2 className="text-base font-semibold text-ink">{title}</h2><span className="text-xs tabular-nums text-ink-3">{count} 条记录</span></div><p className="mt-1 text-xs leading-relaxed text-ink-3">{description}</p></div>
    {tools}
  </header>;
}

export function RecordState({ loading, error, empty, emptyText, onRetry }: { loading: boolean; error: string | null; empty: boolean; emptyText: string; onRetry?: () => void }) {
  if (!error && !loading && !empty) return null;
  const Icon = error ? AlertCircle : loading ? LoaderCircle : Inbox;
  return <div role={error ? "alert" : "status"} className="flex flex-wrap items-center justify-center gap-2 px-4 py-12 text-sm text-ink-3">
    <Icon className={`size-4 ${loading && !error ? "animate-spin" : ""} ${error ? "text-danger" : ""}`} />
    <span className={error ? "text-danger" : undefined}>{error || (loading ? "正在加载记录…" : emptyText)}</span>
    {error && onRetry && (
      <button type="button" onClick={onRetry} className="ml-2 rounded border border-line px-2.5 py-1 text-xs text-ink-2 hover:bg-hover hover:text-ink cursor-pointer">
        重试
      </button>
    )}
  </div>;
}

export function ExpandableRecord({ summary, children, label }: { summary: ReactNode; children: ReactNode; label: string }) {
  const [open, setOpen] = useState(false);
  const detailId = useId();
  return <article className="execution-record">
    <div className="execution-record-summary">
      <div className="min-w-0 flex-1">{summary}</div>
      <button type="button" className="execution-expand" aria-expanded={open} aria-controls={detailId} aria-label={`${open ? "收起" : "展开"}${label}`} onClick={() => setOpen(!open)}>
        <span>{open ? "收起" : "详情"}</span><ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
    </div>
    {open && <section id={detailId} className="execution-record-expanded" aria-label={`${label}详情`}>{children}</section>}
  </article>;
}

export function DetailField({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt className="mb-1 text-xs text-ink-3">{label}</dt><dd className="break-words text-sm text-ink">{children ?? "—"}</dd></div>;
}

export function DetailText({ title, children, danger = false }: { title: string; children: ReactNode; danger?: boolean }) {
  return <section className="mt-6 border-t border-line pt-4"><h3 className={`mb-2 text-xs font-medium ${danger ? "text-danger" : "text-ink-3"}`}>{title}</h3><div className={`whitespace-pre-wrap break-words text-sm leading-7 ${danger ? "text-danger" : "text-ink"}`}>{children}</div></section>;
}
