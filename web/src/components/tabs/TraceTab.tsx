import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import { LogRec } from "../../api/types";
import { fmtTime, NativeSelect, Pager } from "../../ui";
import { RecordHeading, RecordState } from "./ExecutionRecordLayout";

const EVENT_COLOR: Record<string, string> = {
  REASON_CYCLE: "var(--accent-hover)",
  FINDING_PRUNE: "var(--warn)",
  FINDING_INVALIDATE: "var(--danger)",
  INTENT_DISPATCH: "var(--accent)",
  INTENT_SKIP: "var(--text-3)",
  WORKER_START: "var(--accent)",
  WORKER_DONE: "var(--ok)",
  WORKER_FAIL: "var(--danger)",
  WORKER_RETRYING: "var(--warn)",
  WORKER_PROXY_WAITING: "var(--warn)",
  WORKER_DOCKER_WAITING: "var(--warn)",
  WORKER_HANDOFF: "var(--accent-hover)",
  PHEROMONE_DECAY: "var(--text-3)",
  TASK_NO_TERMINAL_PROGRESS_STALE: "var(--warn)",
  TASK_TIMEOUT: "var(--danger)",
  TASK_EXHAUSTED: "var(--ok)",
  TASK_BUDGET_EXHAUSTED: "var(--warn)",
  TASK_REASONING_UNAVAILABLE: "var(--warn)",
  TASK_EXHAUSTION_DEFERRED_ACTIVE_INTENTS: "var(--warn)",
  TASK_EXHAUSTION_DEFERRED_COVERAGE: "var(--warn)",
  TASK_EXHAUSTION_DEFERRED_REPROOF: "var(--warn)",
  TOOL_CALL: "var(--text-2)",
};

const EVENT_GROUPS = [
  { value: "", label: "全部分组" },
  { value: "governance", label: "治理事件" },
  { value: "reasoning", label: "推演调度" },
  { value: "intent", label: "意图队列" },
  { value: "worker", label: "Agent 执行" },
];

// 事件枚举仅负责展示翻译，筛选值原样传递给 API。
const EVENT_LABELS: Record<string, string> = {
  REASON_CYCLE: "推演与调度", FINDING_PRUNE: "发现已剪枝", FINDING_INVALIDATE: "发现已失效",
  INTENT_DISPATCH: "意图已派发", INTENT_SKIP: "意图已跳过", WORKER_START: "Agent 开始执行",
  WORKER_DONE: "Agent 执行完成", WORKER_FAIL: "Agent 执行失败", WORKER_RETRYING: "Agent 等待重试",
  WORKER_PROXY_WAITING: "等待代理就绪", WORKER_DOCKER_WAITING: "等待执行环境", WORKER_HANDOFF: "Agent 工作交接",
  PHEROMONE_DECAY: "调度权重衰减", TASK_NO_TERMINAL_PROGRESS_STALE: "任务进展停滞",
  TASK_TIMEOUT: "任务超时", TASK_EXHAUSTED: "任务线索穷尽", TASK_BUDGET_EXHAUSTED: "运行预算耗尽",
  TASK_REASONING_UNAVAILABLE: "推演服务不可用", TASK_EXHAUSTION_DEFERRED_ACTIVE_INTENTS: "等待活跃意图完成",
  TASK_EXHAUSTION_DEFERRED_COVERAGE: "等待覆盖检查", TASK_EXHAUSTION_DEFERRED_REPROOF: "等待复核完成", TOOL_CALL: "工具调用",
};

const PAGE_SIZE = 30;

type TraceTabPreset = {
  event?: string;
  eventGroup?: string;
  token?: number;
};

export default function TraceTab({
  taskId,
  preset,
  terminal = false,
}: {
  taskId: number;
  preset?: TraceTabPreset;
  terminal?: boolean;
}) {
  const [event, setEvent] = useState(preset?.event ?? "");
  const [eventGroup, setEventGroup] = useState(preset?.eventGroup ?? "");
  const [page, setPage] = useState(1);
  const [newestFirst, setNewestFirst] = useState(false);
  const { data, isPending, error, refetch } = useQuery<LogRec[]>({
    queryKey: ["task-trace", taskId, event, eventGroup],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams();
      if (event) params.set("event", event);
      if (eventGroup) params.set("event_group", eventGroup);
      const suffix = params.toString() ? `?${params.toString()}` : "";
      return api.get(`/api/tasks/${taskId}/trace${suffix}`, { signal }).then((r) => r.data);
    },
    refetchInterval: terminal ? false : 4000,
  });

  useEffect(() => {
    setEvent(preset?.event ?? "");
    setEventGroup(preset?.eventGroup ?? "");
    setPage(1);
  }, [taskId, preset?.event, preset?.eventGroup, preset?.token]);

  const items = useMemo(() => [...(data ?? [])].sort((a, b) => {
    const order = (a.timestamp ?? "").localeCompare(b.timestamp ?? "") || a.id - b.id;
    return newestFirst ? -order : order;
  }), [data, newestFirst]);
  const eventOptions = [...new Set([...Object.keys(EVENT_LABELS), ...items.map((item) => item.event_type).filter((value): value is string => !!value)])];
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = items.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return <div>
    <RecordHeading title="决策回放" description="按时间查看推演、派发、执行和收尾事件，展开事件可核对原始记录。" count={items.length} />
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-1.5" aria-label="决策事件分组">
        {EVENT_GROUPS.map((group) => <button type="button" key={group.value} aria-pressed={eventGroup === group.value} className="execution-filter" onClick={() => { setEventGroup(group.value); setEvent(""); setPage(1); }}>{group.label}</button>)}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-xs text-ink-3">事件类型
          <NativeSelect aria-label="事件类型" value={event} onChange={(e) => { setEvent(e.target.value); setPage(1); }} className="w-auto min-w-[140px]">
            <option value="">全部事件</option>{eventOptions.map((value) => <option key={value} value={value}>{EVENT_LABELS[value] ?? value}</option>)}
          </NativeSelect>
        </label>
        <button type="button" onClick={() => { setNewestFirst((value) => !value); setPage(1); }} className="execution-filter">{newestFirst ? "最新在前 ↓" : "最早在前 ↑"}</button>
      </div>
    </div>
    <RecordState
      loading={isPending && !data}
      error={error ? apiErrorMessage(error, "加载决策回放失败") : null}
      empty={!items.length}
      emptyText="暂无匹配的决策事件"
      onRetry={() => void refetch()}
    />
    {items.length > 0 && <div className="rounded-lg border border-line bg-surface px-5 py-6 sm:px-7"><ol className="execution-timeline">
      {paged.map((item) => <li key={item.id} className="execution-timeline-entry">
        <span className="execution-timeline-dot" style={{ background: EVENT_COLOR[item.event_type ?? ""] ?? "var(--text-3)" }} />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-sm font-semibold text-ink">{EVENT_LABELS[item.event_type ?? ""] ?? item.event_type ?? "执行事件"}</h3>
          {item.agent_id != null && <span className="text-xs text-accent">Agent #{item.agent_id}</span>}
          <time className="text-xs tabular-nums text-ink-3">{fmtTime(item.timestamp)}</time>
        </div>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-ink-2">{item.message}</p>
        <details className="mt-2 text-xs text-ink-3">
          <summary className="w-fit cursor-pointer transition-colors hover:text-accent">事件详情</summary>
          <dl className="mt-3 grid grid-cols-1 gap-2 rounded-md bg-canvas p-3 sm:grid-cols-2">
            <div>事件编号：#{item.id}</div><div className="break-all">事件类型：{item.event_type || "—"}</div>
            <div className="break-all">来源模块：{item.module || "—"}</div><div>日志级别：{item.level}</div>
            {item.react_iteration != null && <div>推演轮次：{item.react_iteration}</div>}
          </dl>
        </details>
      </li>)}
    </ol></div>}
    {totalPages > 1 && <Pager page={safePage} pageSize={PAGE_SIZE} total={items.length} onPageChange={setPage} />}
  </div>;
}
