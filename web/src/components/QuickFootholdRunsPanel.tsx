/** 快速打点扫描 run 面板:轮询 QUICK_FOOTHOLD_SCAN run,展示阶段进度 / 工具命中 / 派生任务。 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Rocket, RotateCw, Zap } from "lucide-react";
import api from "../api/client";
import { apiErrorMessage } from "../api/errors";
import { EmptyState, StatusPill, Spinner, TBody, TD, TH, THead, Table, Tooltip, TR, toast } from "../ui";

export interface QuickFootholdRun {
  id: number;
  project_id: number;
  trigger: string;
  scan_profile: string;
  status: string;
  stats: Record<string, any>;
  configuration?: Record<string, any> | null;
  started_at?: string | null;
  completed_at?: string | null;
  error_summary?: string | null;
  created_at?: string | null;
}

const POLL_INTERVAL_MS = 8000;
const ACTIVE_STATES = ["PENDING", "RUNNING"];

const STATUS_TONE: Record<string, "run" | "ok" | "fail" | "wait" | "idle"> = {
  PENDING: "idle",
  RUNNING: "run",
  COMPLETED: "ok",
  FAILED: "fail",
  PARTIAL: "wait",
  CANCELLED: "wait",
};

const STAGE_LABEL: Record<string, string> = {
  probe: "httpx 探活",
  fscan: "fscan 扫描",
  nuclei: "nuclei 指纹扫描",
  derive: "任务派生",
  completed: "已完成",
};

function stageTag(stats: Record<string, any>) {
  const stage = String(stats?.stage || "");
  if (!stage) return <StatusPill tone="idle" label="待启动" pulse={false} />;
  return <StatusPill tone={stage === "completed" ? "ok" : "run"} label={STAGE_LABEL[stage] ?? stage} pulse={false} />;
}

function severityTags(bySeverity?: Record<string, number>) {
  if (!bySeverity) return null;
  const entries = Object.entries(bySeverity).filter(([, n]) => Number(n) > 0);
  if (!entries.length) return <span className="opacity-50">无命中</span>;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {entries.map(([sev, n]) => (
        <StatusPill
          key={sev}
          tone={sev === "critical" ? "fail" : "wait"}
          label={`${sev} × ${n}`}
          pulse={false}
        />
      ))}
    </span>
  );
}

export default function QuickFootholdRunsPanel({ projectId }: { projectId: number }) {
  const [runs, setRuns] = useState<QuickFootholdRun[]>([]);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<QuickFootholdRun[]>(
        `/api/projects/${projectId}/asset-intelligence/runs`,
        { params: { limit: 60 } },
      );
      setRuns(data.filter((run) => run.scan_profile === "QUICK_FOOTHOLD_SCAN"));
    } catch (error) {
      toast.error(apiErrorMessage(error, "快速打点扫描记录加载失败"));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  // 有活跃 run 时轮询,全部终态后停止(卸载时清理定时器)。
  useEffect(() => {
    const active = runs.some((run) => ACTIVE_STATES.includes(run.status));
    if (!active) return;
    timerRef.current = setTimeout(load, POLL_INTERVAL_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [runs, load]);

  const pill = (tone: "run" | "ok" | "fail" | "wait" | "idle", label: string) => (
    <StatusPill tone={tone} label={label} pulse={false} />
  );

  return (
    <section className="qf-panel" style={{ marginTop: 16 }}>
      <header className="mb-2 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <Zap className="size-4 text-accent" />
          <b style={{ letterSpacing: 1 }}>快速打点扫描</b>
          <span className="text-xs opacity-60">
            按已选采集器执行，依据采集结果派生验证任务
          </span>
        </span>
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-line px-2 py-1 text-xs text-ink-2 transition-colors hover:border-line-strong"
          onClick={() => { setLoading(true); load(); }}
        >
          <RotateCw className={loading ? "size-3.5 animate-spin" : "size-3.5"} />
          刷新
        </button>
      </header>
      {loading && runs.length === 0 ? (
        <div className="py-8 text-center"><Spinner /></div>
      ) : runs.length === 0 ? (
        <EmptyState
          title="暂无快速打点记录"
          description="发起工作时显式选择快速打点"
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <THead>
              <TR>
                <TH className="w-16">Run</TH>
                <TH className="w-44">状态</TH>
                <TH className="w-40">目标</TH>
                <TH className="w-24">存活</TH>
                <TH className="w-48">fscan 命中</TH>
                <TH className="w-48">nuclei 命中</TH>
                <TH className="w-24">派生任务</TH>
                <TH className="w-40">时间</TH>
              </TR>
            </THead>
            <TBody>
              {runs.map((run) => {
                const cfg = run.configuration || {};
                const total = cfg.origins?.length ?? run.stats?.origins_total ?? 0;
                const rejected = cfg.rejected_targets?.length ?? 0;
                const invalid = cfg.invalid_targets?.length ?? 0;
                const fscan = run.stats?.fscan;
                const nuclei = run.stats?.nuclei;
                const failures = run.stats?.stage_failures || {};
                const hasProbe = cfg.collectors?.includes("httpx");
                const probeObserved = Array.isArray(run.stats?.probe);
                return (
                  <TR key={run.id}>
                    <TD><code>#{run.id}</code></TD>
                    <TD>
                      <span className="inline-flex items-center gap-1.5">
                        {pill(STATUS_TONE[run.status] ?? "idle", run.status)}
                        {ACTIVE_STATES.includes(run.status) && stageTag(run.stats)}
                      </span>
                    </TD>
                    <TD>
                      <span className="inline-flex flex-wrap items-center gap-1">
                        <span className="text-ink-2">{total} 个单元</span>
                        {rejected > 0 && (
                          <Tooltip content={(cfg.rejected_targets || []).map((item: any) => `${item.target}:${item.reason}`).join("\n")}>
                            <span>{pill("wait", `scope 剔除 ${rejected}`)}</span>
                          </Tooltip>
                        )}
                        {invalid > 0 && (
                          <Tooltip content={(cfg.invalid_targets || []).join("\n")}>
                            <span>{pill("idle", `无效 ${invalid}`)}</span>
                          </Tooltip>
                        )}
                      </span>
                    </TD>
                    <TD className="tabular-nums text-ink-2">
                      {probeObserved || (!cfg.collectors && "live_origins" in (run.stats || {}))
                        ? `${run.stats?.live_origins ?? 0} / ${run.stats?.origins_total ?? total}`
                        : <span className="opacity-50">{hasProbe && ACTIVE_STATES.includes(run.status) ? "待探测" : "—"}</span>}
                    </TD>
                    <TD>
                      {!fscan ? <span className="opacity-50">{failures.fscan ? "失败" : "—"}</span> : (
                        <span className="inline-flex flex-wrap items-center gap-1">
                          {pill("run", `${fscan.vuln_count ?? 0} 条`)}
                          {severityTags(fscan.by_severity)}
                          {fscan.failed_batches > 0 && (
                            <Tooltip content={`共 ${fscan.batches} 批,失败 ${fscan.failed_batches} 批(部分结果可用)`}>
                              <span>{pill("wait", `批失败 ${fscan.failed_batches}`)}</span>
                            </Tooltip>
                          )}
                        </span>
                      )}
                    </TD>
                    <TD>
                      {!nuclei ? <span className="opacity-50">{failures.nuclei ? "未完成" : "—"}</span> : (
                        <span className="inline-flex flex-wrap items-center gap-1">
                          {nuclei.skipped && <Tooltip content="nuclei 未启用"><span>{pill("idle", "跳过")}</span></Tooltip>}
                          {nuclei.failed && <Tooltip content={nuclei.failed}><span>{pill("wait", "失败")}</span></Tooltip>}
                          {!nuclei.skipped && !nuclei.failed && pill("wait", `${nuclei.hits ?? 0} 条`)}
                          {severityTags(nuclei.by_severity)}
                        </span>
                      )}
                    </TD>
                    <TD>
                      {!("tasks_created" in (run.stats || {}))
                        ? <span className="opacity-50">待派生</span>
                        : (run.stats?.tasks_created ?? 0) > 0
                          ? <span className="inline-flex items-center gap-1 text-ok"><Rocket className="size-3.5" />{run.stats.tasks_created}</span>
                          : pill("idle", "0")}
                    </TD>
                    <TD>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="text-xs tabular-nums text-ink-3">{run.created_at ? run.created_at ? new Date(run.created_at).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) : "—" : "—"}</span>
                        {run.error_summary && (
                          <Tooltip content={run.error_summary}>
                            <span>{pill("fail", "失败原因")}</span>
                          </Tooltip>
                        )}
                      </span>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </div>
      )}
      <div className="mt-2 rounded-md border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-xs text-ink-2">
        命中凭证 / POC 线索直接注入派生任务黑板;未命中目标不消耗推理预算。批量目标输入支持几百个 URL / 域名 / IP。
      </div>
    </section>
  );
}
