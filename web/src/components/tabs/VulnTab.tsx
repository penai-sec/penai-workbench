import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import type { VulnResponse, Vulnerability } from "../../api/types";
import { ErrorState, MetricStrip, SeverityBadge, Skeleton, TBody, TD, TH, THead, Table, TR, Tooltip } from "../../ui";
import { cn } from "../../ui/cn";
import { fmtShortTime, fmtTime } from "../../ui";
import VulnerabilityDetailModal from "../VulnerabilityDetailModal";
import { cleanSummaryText } from "../../utils/vulnDetail";
import { VulnerabilityProofStatus, VulnerabilityPathStatus } from "../VulnerabilityStatus";

export default function VulnTab({ taskId, search = "", terminal = false }: { taskId: number; search?: string; terminal?: boolean }) {
  const [selectedVulnId, setSelectedVulnId] = useState<number | null>(null);
  const [tabKey, setTabKey] = useState<"all" | "in_path" | "off_path">("all");
  const [proofFilter, setProofFilter] = useState<"all" | "proven" | "unproven">("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const { data, error, isPending, refetch } = useQuery<VulnResponse>({
    queryKey: ["task-vulns", taskId],
    queryFn: ({ signal }) => api.get(`/api/tasks/${taskId}/vulnerabilities`, { signal }).then((r) => r.data),
    refetchInterval: terminal ? false : 5000,
  });

  const inPath = data?.in_path ?? [];
  const offPath = data?.off_path ?? [];
  const stats = data?.stats ?? {};
  const q = search.toLowerCase();
  const matchFilter = (v: Vulnerability) => {
    const matchText =
      !q ||
      v.title?.toLowerCase().includes(q) ||
      v.type?.toLowerCase().includes(q) ||
      v.severity?.toLowerCase().includes(q) ||
      v.summary?.toLowerCase().includes(q);
    if (!matchText) return false;
    if (proofFilter === "proven") return Boolean(v.confirmed || v.proof_state === "IMPACT_PROVEN");
    if (proofFilter === "unproven") return !v.confirmed && v.proof_state !== "IMPACT_PROVEN";
    return true;
  };
  const inPathShown = inPath.filter(matchFilter);
  const offPathShown = offPath.filter(matchFilter);

  const currentList = tabKey === "all" ? [...inPathShown, ...offPathShown] : tabKey === "in_path" ? inPathShown : offPathShown;
  const totalCount = inPath.length + offPath.length;
  const unprovenCount = stats.UNPROVEN ?? [...inPath, ...offPath].filter((v) => !v.confirmed && v.proof_state !== "IMPACT_PROVEN").length;

  const segCls = (active: boolean) =>
    cn("cursor-pointer rounded-[7px] px-3 py-1.5 text-xs transition-colors", active ? "bg-accent-soft font-medium text-accent" : "text-ink-2 hover:text-ink");

  if (error && !data) return <ErrorState message={apiErrorMessage(error, "加载任务漏洞失败")} onRetry={() => void refetch()} />;
  if (isPending || !data) return <div role="status" aria-label="正在加载漏洞列表"><Skeleton className="h-24 w-full" /></div>;

  return (
    <div>
      <MetricStrip
        columns="grid-cols-3 sm:grid-cols-4 xl:grid-cols-9"
        className="mb-4"
        items={[
          { label: "严重", value: stats["CRITICAL"] ?? 0, tone: "danger" },
          { label: "高危", value: stats["HIGH"] ?? 0, tone: "warn" },
          { label: "中危", value: stats["MEDIUM"] ?? 0, tone: "warn" },
          { label: "低危", value: stats["LOW"] ?? 0, tone: "ok" },
          { label: "信息", value: stats["INFO"] ?? 0 },
          { label: "待证明", value: unprovenCount },
          { label: "已关联路径", value: stats.IN_PATH ?? inPath.length, tone: "ok" },
          { label: "未关联路径", value: stats.OFF_PATH ?? offPath.length, tone: "accent" },
          { label: "全部发现", value: totalCount },
        ]}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-sm border border-line bg-surface p-0.5">
            <button type="button" aria-pressed={tabKey === "all"} onClick={() => setTabKey("all")} className={segCls(tabKey === "all")}>
              全部发现 ({inPathShown.length + offPathShown.length})
            </button>
            <button type="button" aria-pressed={tabKey === "in_path"} onClick={() => setTabKey("in_path")} className={segCls(tabKey === "in_path")}>
              已关联路径 ({inPathShown.length})
            </button>
            <button type="button" aria-pressed={tabKey === "off_path"} onClick={() => setTabKey("off_path")} className={segCls(tabKey === "off_path")}>
              未关联路径 ({offPathShown.length})
            </button>
          </div>
          <div className="flex items-center gap-0.5 rounded-sm border border-line bg-surface p-0.5" role="group" aria-label="按证明状态筛选">
            <button type="button" aria-pressed={proofFilter === "all"} onClick={() => setProofFilter("all")} className={segCls(proofFilter === "all")}>
              全部状态
            </button>
            <button type="button" aria-pressed={proofFilter === "proven"} onClick={() => setProofFilter("proven")} className={segCls(proofFilter === "proven")}>
              已证明
            </button>
            <button type="button" aria-pressed={proofFilter === "unproven"} onClick={() => setProofFilter("unproven")} className={segCls(proofFilter === "unproven")}>
              待证明
            </button>
          </div>
        </div>
        <div className="text-xs text-ink-3">
          证明状态与目标路径关联分别展示；路径归属不代表漏洞已证明
        </div>
      </div>

      {currentList.length === 0 ? (
        <div className="py-10 text-center text-sm text-ink-3">
          {search ? "没有匹配的安全发现" : tabKey === "all" ? "暂无安全发现" : tabKey === "in_path" ? "暂无已关联目标路径的发现" : "暂无未关联目标路径的发现"}
        </div>
      ) : (
        <Table>
          <THead>
            <TR>
              <TH className="w-24">严重度</TH>
              <TH>漏洞信息</TH>
              <TH className="w-56">影响位置</TH>
              <TH className="w-36">证明状态</TH>
              <TH className="w-24">发现时间</TH>
            </TR>
          </THead>
          <TBody>
            {currentList.map((r) => {
              const isExpanded = expandedId === r.id;
              return (
                <FragmentRow
                  key={r.id}
                  expanded={isExpanded}
                  onToggle={() => setExpandedId(isExpanded ? null : r.id)}
                  detail={
                    <div className="flex flex-col gap-2 py-1">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-[13px] font-semibold text-ink">漏洞摘要与线索</div>
                        <button type="button" onClick={() => setSelectedVulnId(r.id)} className="cursor-pointer text-xs text-accent">
                          查看完整案例详情 →
                        </button>
                      </div>
                      {r.summary ? (
                        <p className="text-xs leading-relaxed text-ink-2">{cleanSummaryText(r.summary)}</p>
                      ) : (
                        <p className="text-xs text-ink-3">暂无额外摘要描述，点击右上角查看完整动作证据与利用方式。</p>
                      )}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3">
                        {r.location && <span>影响位置：<span className="font-mono text-ink">{r.location}</span></span>}
                        {r.parameter && <span>触发参数：<span className="font-mono text-ink">{r.parameter}</span></span>}
                        {r.verified_by && <span>验证方式：<span className="text-ink">{r.verified_by}</span></span>}
                        {r.proof_gap && <span>当前缺口：<span className="text-warn">{r.proof_gap}</span></span>}
                      </div>
                    </div>
                  }
                  main={
                    <>
                      <TD><SeverityBadge severity={r.severity} provisional={Boolean(r.severity_provisional)} /></TD>
                      <TD className="max-w-0">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setSelectedVulnId(r.id)}
                            className="block max-w-full cursor-pointer break-all text-left text-[13px] font-semibold leading-snug text-ink transition-colors hover:text-accent"
                            title={r.title}
                          >
                            {r.title}
                          </button>
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-ink-3">
                            <span className="font-mono">#{r.id}</span>
                            <span className="opacity-40">·</span>
                            {r.in_path && <><VulnerabilityPathStatus inPath={r.in_path} /><span className="opacity-40">·</span></>}
                            {r.type && <><span className="rounded-full bg-hover px-2 py-0.5">{r.type}</span><span className="opacity-40">·</span></>}
                            {r.variants && r.variants.length > 0 && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">+{r.variants.length} 变体</span>}

                          </div>
                        </div>
                      </TD>
                      <TD>
                        {r.location ? (
                          <Tooltip content={r.location}>
                            <span className="vulnerability-location block max-w-52 truncate pt-0.5 font-mono text-xs text-ink-2">{r.location}</span>
                          </Tooltip>
                        ) : (
                          <span className="text-ink-3">—</span>
                        )}
                      </TD>
                      <TD><VulnerabilityProofStatus vulnerability={r} /></TD>
                      <TD>
                        <span title={fmtTime(r.created_at)} className="text-xs tabular-nums text-ink-3">{fmtShortTime(r.created_at)}</span>
                      </TD>
                    </>
                  }
                />
              );
            })}
          </TBody>
        </Table>
      )}

      <VulnerabilityDetailModal
        findingId={selectedVulnId}
        open={selectedVulnId !== null}
        onClose={() => setSelectedVulnId(null)}
      />
    </div>
  );
}

function FragmentRow({ main, detail, expanded, onToggle }: { main: React.ReactNode; detail: React.ReactNode; expanded: boolean; onToggle: () => void }) {
  return (
    <>
      <TR className="cursor-pointer" onClick={onToggle}>{main}</TR>
      {expanded && (
        <TR onClick={(event) => event.stopPropagation()}>
          <TD colSpan={5} className="whitespace-normal bg-canvas/40">{detail}</TD>
        </TR>
      )}
    </>
  );
}
