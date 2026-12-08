import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import { FindingNode, FindingDetail, SEVERITY_COLORS } from "../../api/types";
import { ErrorState, Skeleton, toast } from "../../ui";

export default function FindingsTab({ taskId, readOnly = false, terminal = false }: { taskId: number; readOnly?: boolean; terminal?: boolean }) {
  const { data: roots, error, isPending, refetch } = useQuery<FindingNode[]>({
    queryKey: ["task-findings", taskId],
    queryFn: ({ signal }) => api.get(`/api/tasks/${taskId}/findings/tree`, { signal }).then((r) => r.data),
    refetchInterval: terminal ? false : 5000,
  });
  const [sel, setSel] = useState<FindingDetail | null>(null);
  const [invalidating, setInvalidating] = useState(false);

  const openDetail = async (id: number) => {
    try {
      const { data } = await api.get(`/api/tasks/${taskId}/findings/${id}`);
      setSel(data);
    } catch (error) {
      toast.error(apiErrorMessage(error, "加载节点详情失败"));
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="md:col-span-2 rounded-lg border border-line bg-surface p-4 shadow-card overflow-auto">
        <div className="text-sm font-semibold text-ink mb-3 pb-2 border-b border-line">Findings DAG 拓扑树</div>
        {error && !roots ? (
          <ErrorState message={apiErrorMessage(error, "加载发现拓扑失败")} onRetry={() => void refetch()} />
        ) : isPending && !roots ? (
          <Skeleton className="h-24 w-full" />
        ) : !roots || roots.length === 0 ? (
          <div className="text-ink-3 text-sm py-6 text-center">暂无发现</div>
        ) : (
          <div className="space-y-1">
            {roots.map((r) => (
              <TreeNode key={r.id} node={r} depth={0} onClick={openDetail} />
            ))}
          </div>
        )}
      </div>
      <div className="rounded-lg border border-line bg-surface p-4 shadow-card self-start sticky top-4">
        <div className="text-sm font-semibold text-ink mb-3 pb-2 border-b border-line">节点详情</div>
        {sel ? (
          <div className="space-y-2 text-sm">
            <DetailRow label="ID" value={`#${sel.id}`} />
            <DetailRow label="类型" value={sel.type} />
            <DetailRow label="严重度" value={sel.severity} />
            <DetailRow label="权重" value={sel.weight.toFixed(2)} />
            <DetailRow label="状态" value={sel.status} />
            <DetailRow label="分区" value={sel.scope_group ?? "—"} />
            <DetailRow label="所属案例" value={sel.security_case_id ? `案例 #${sel.security_case_id}` : "未绑定"} />
            {sel.fact_kind && <DetailRow label="事实级别" value={sel.fact_kind} />}
            {sel.verification_state && <DetailRow label="验证状态" value={sel.verification_state} />}
            <DetailRow label="父节点" value={sel.parent_id ? `#${sel.parent_id}` : "根"} />
            <DetailRow
              label="有效性"
              value={sel.dismissed ? "已忽略" : sel.is_dead_end ? "死路" : sel.is_valid ? "有效" : "已失效"}
            />
            <DetailRow label="零进展计数" value={String(sel.no_progress_count)} />
            <div>
              <div className="mb-1 text-xs text-ink-3">内容</div>
              <div className="max-h-48 overflow-auto whitespace-pre-wrap rounded border border-line bg-log p-2 text-xs text-ink-2">
                {sel.content}
              </div>
            </div>
            {sel.thinking_preview && (
              <div>
                <div className="mb-1 text-xs text-ink-3">思考预览</div>
                <div className="max-h-32 overflow-auto whitespace-pre-wrap rounded border border-line bg-log p-2 text-xs text-ink-2">
                  {sel.thinking_preview}
                </div>
              </div>
            )}
            {!readOnly && !sel.is_dead_end && (
              <button
                type="button"
                disabled={invalidating}
                onClick={async () => {
                  setInvalidating(true);
                  try {
                    await api.post(`/api/tasks/${taskId}/findings/${sel.id}/invalidate`);
                    toast.success("已标记为死路");
                    await Promise.all([openDetail(sel.id), refetch()]);
                  } catch (error) {
                    toast.error(apiErrorMessage(error, "标记死路失败"));
                  } finally {
                    setInvalidating(false);
                  }
                }}
                className="mt-2 w-full rounded border border-danger/40 bg-danger/15 py-1.5 text-xs text-danger hover:bg-danger/25 disabled:opacity-50"
              >
                {invalidating ? "处理中…" : "标记为死路 (人工剪枝)"}
              </button>
            )}
          </div>
        ) : (
          <div className="text-slate-600 text-sm">点击左侧节点查看详情</div>
        )}
      </div>
    </div>
  );
}

function TreeNode({
  node,
  depth,
  onClick,
}: {
  node: FindingNode;
  depth: number;
  onClick: (id: number) => void;
}) {
  const color = SEVERITY_COLORS[node.severity] ?? "var(--text-3)";
  const dim = node.is_dead_end || !node.is_valid;
  return (
    <div>
      <div
        onClick={() => onClick(node.id)}
        className="flex items-center gap-2 py-1 px-2 rounded hover:bg-hover cursor-pointer"
        style={{ marginLeft: depth * 18 }}
      >
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ background: dim ? "#475569" : color, boxShadow: dim ? "none" : `0 0 6px ${color}` }}
        />
        <span
          className="text-xs font-medium"
          style={{ color: dim ? "var(--text-3)" : color, textDecoration: node.is_dead_end ? "line-through" : "none" }}
        >
          [{node.severity}] {node.type}
        </span>
        {node.no_progress_count > 0 && !node.is_dead_end && (
          <span className="text-[10px] text-amber-400">⚠×{node.no_progress_count}</span>
        )}
        <span className="text-[11px] text-slate-500 truncate flex-1">
          {node.content.slice(0, 60)}
        </span>
      </div>
      {node.children.map((c) => (
        <TreeNode key={c.id} node={c} depth={depth + 1} onClick={onClick} />
      ))}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-ink-3 text-xs">{label}</span>
      <span className="text-ink text-xs text-right font-medium">{value}</span>
    </div>
  );
}
