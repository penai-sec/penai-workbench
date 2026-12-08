import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import type { Intent } from "../../api/types";
import { Pager, StatusPill } from "../../ui";
import { statusLabel } from "../../ui/StatusPill";
import { fmtTime } from "../../ui/format";
import { DetailField, DetailText, ExpandableRecord, RecordHeading, RecordState } from "./ExecutionRecordLayout";

const STATUSES = ["", "pending", "running", "done", "failed", "dead"];
const PAGE_SIZE = 15;

function retryNote(intent: Intent): string | null {
  if (intent.next_retry_at) return `下次重试：${fmtTime(intent.next_retry_at)}`;
  if ((intent.transient_retry_count ?? 0) > 0) return `瞬时重试 ${intent.transient_retry_count} 次${intent.last_failure_kind ? ` · ${intent.last_failure_kind}` : ""}`;
  if ((intent.alt_retry_count ?? 0) > 0) return `换策略重试 ${intent.alt_retry_count} 次`;
  return intent.last_failure_kind || null;
}

export default function IntentsTab({ taskId, search = "", searchControl, terminal = false }: { taskId: number; search?: string; searchControl?: ReactNode; terminal?: boolean }) {
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [taskId, search, filter]);
  const { data, isPending, error, refetch } = useQuery<Intent[]>({
    queryKey: ["task-intents", taskId],
    queryFn: ({ signal }) => api.get(`/api/tasks/${taskId}/intents`, { signal }).then((r) => r.data.items ?? []),
    refetchInterval: terminal ? false : 4000,
  });
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return (data ?? []).filter((i) => (!filter || i.status === filter) && (!q || [i.id, i.suggested_agent, i.direction, i.reasoning, i.scope_group, i.status].some((value) => String(value ?? "").toLowerCase().includes(q))));
  }, [data, search, filter]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return <div>
    <RecordHeading tools={searchControl} title="意图队列" description="查看待办方向、建议执行者与派发依据，按状态跟踪每项意图。" count={filtered.length} />
    <div className="mb-4 flex flex-wrap gap-1.5" aria-label="意图状态筛选">
      {STATUSES.map((s) => <button type="button" key={s || "all"} aria-pressed={filter === s} onClick={() => { setFilter(s); setPage(1); }} className="execution-filter">
        {s ? statusLabel(s) : "全部"}<span className="ml-2 tabular-nums opacity-70">{(data ?? []).filter((i) => !s || i.status === s).length}</span>
      </button>)}
    </div>
    <RecordState
      loading={isPending && !data}
      error={error ? apiErrorMessage(error, "加载意图队列失败") : null}
      empty={!filtered.length}
      emptyText="没有匹配的意图"
      onRetry={() => void refetch()}
    />
    {paged.length > 0 && <div className="execution-records">
      {paged.map((intent) => <ExpandableRecord key={intent.id} label={`意图 #${intent.id}`} summary={
        <div className="execution-intent-row">
          <div className="execution-intent-priority"><span className="text-[10px] text-ink-3">优先级</span><strong className="text-lg font-semibold tabular-nums text-ink">{intent.priority}</strong></div>
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-3"><span className="text-xs text-ink-3">意图 #{intent.id}</span><StatusPill status={intent.status} />{intent.scope_group && <span className="text-xs text-ink-3">分区 · {intent.scope_group}</span>}</div>
            <h3 className="whitespace-pre-wrap break-words text-sm font-semibold leading-7 text-ink">{intent.direction || "未填写执行方向"}</h3>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ink-3">{intent.trigger_finding_id != null ? `触发发现 #${intent.trigger_finding_id}` : "无触发发现"}</span><ArrowRight className="size-3 text-ink-3" /><span className="text-accent">建议 {intent.suggested_agent || "未指定 Agent"} 执行</span>
            </div>
            <p className="mt-3 line-clamp-2 break-words text-xs leading-6 text-ink-2"><span className="mr-2 text-ink-3">派发依据</span>{intent.reasoning || "未记录派发依据"}</p>
            {retryNote(intent) && <p className="mt-2 text-xs text-warn">{retryNote(intent)}</p>}
          </div>
        </div>
      }>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div><h4 className="mb-2 text-xs font-medium text-ink-3">完整派发依据</h4><p className="whitespace-pre-wrap break-words text-sm leading-7 text-ink">{intent.reasoning || "未记录派发依据"}</p></div>
          <dl className="grid grid-cols-2 gap-5">
            <DetailField label="创建者">{intent.created_by || "—"}</DetailField>
            <DetailField label="执行通道">{intent.lane || "未指定"}</DetailField>
            <DetailField label="创建时间">{fmtTime(intent.created_at)}</DetailField>
            <DetailField label="更新时间">{fmtTime(intent.updated_at)}</DetailField>
          </dl>
        </div>
        {intent.metadata && <DetailText title="原始元数据"><pre className="whitespace-pre-wrap break-words text-xs">{JSON.stringify(intent.metadata, null, 2)}</pre></DetailText>}
      </ExpandableRecord>)}
    </div>}
    {totalPages > 1 && <Pager page={safePage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />}
  </div>;
}
