import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { imBotsApi, type ImBot } from "../../api/imBots";
import { apiErrorMessage } from "../../api/errors";
import { Button, ErrorState, Skeleton, toast } from "../../ui";
import { getImBotIcon } from "./ImBotIcons";
import { useAuth } from "../../hooks/useAuth";
import { CheckCircle2 } from "lucide-react";
import CredentialsConfigModal from "./CredentialsConfigModal";

const statuses: Record<string, string> = {
  PENDING: "等待发送",
  SENT: "平台已接受",
  FAILED: "发送失败",
  CANCELLED: "已取消",
};
const DEFAULT_GROUPS = [
  { key: "approval", label: "审批" },
  { key: "work", label: "任务" },
  { key: "finding", label: "漏洞" },
  { key: "report", label: "报告" },
  { key: "system", label: "系统" },
];
const FALLBACK_KEYS: Record<string, string[]> = {
  approval: ["copilot_action_pending", "approval_pending", "approval_decided", "project_request", "human_intervention_pending"],
  work: ["work_terminal", "task_terminal", "work_milestone"],
  finding: ["reportable_finding", "monitor_hit", "sla_alert", "regression_detected"],
  report: ["report_ready"],
  system: ["budget_paused", "run_attention"],
};
function connectionLabel(status?: string): string {
  return status === "CONNECTED"
    ? "已连接"
    : status === "CONNECTING"
      ? "连接中…"
      : status === "ERROR"
        ? "连接失败"
        : status === "NOTIFICATION_ONLY"
          ? "仅通知通道"
          : "未连接";
}
export default function ImBotsSettings() {
  const client = useQueryClient();
  const auth = useAuth();
  const [active, setActive] = useState<ImBot | null>(null);
  const [offset, setOffset] = useState(0);
  const [retrying, setRetrying] = useState<number | null>(null);
  const bots = useQuery({
    queryKey: ["im-bots-settings", auth?.user?.id],
    queryFn: imBotsApi.list,
    refetchInterval: 3000,
  });
  const deliveries = useQuery({
    queryKey: ["im-deliveries", auth?.user?.id, offset],
    queryFn: () => imBotsApi.deliveries(offset),
    refetchInterval: 5000,
  });
  const retry = async (id: number) => {
    setRetrying(id);
    try {
      await imBotsApi.retry(id);
      await client.invalidateQueries({ queryKey: ["im-deliveries"] });
    } catch (e) {
      toast.error(apiErrorMessage(e, "重新发送失败"));
    } finally {
      setRetrying(null);
    }
  };
  if (bots.isPending) return <Skeleton className="h-64 w-full" />;
  if (bots.isError)
    return (
      <ErrorState
        title="加载通讯软件配置失败"
        message={apiErrorMessage(bots.error)}
        onRetry={() => void bots.refetch()}
      />
    );
  return (
    <section className="flex flex-col gap-5" aria-label="个人机器人连接">
      <div>
        <h2 className="text-base font-semibold text-ink">我的 IM 连接</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-3">
          连接仅属于当前账号，手机操作沿用本人权限。审批、切换会话和 Copilot
          追问都可在聊天里直接完成——企业微信/飞书点按钮，微信/QQ/钉钉回复操作码（单卡也可直接回复序号）。
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {bots.data.items.map((bot) => (
          <div
            key={bot.bot_type}
            className={`flex items-center gap-4 rounded-xl border p-4 transition-colors ${bot.connection?.status === "CONNECTED" ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20" : "border-line bg-surface"}`}
          >
            {getImBotIcon(bot.bot_type, "size-10 shrink-0")}
            <div className="min-w-0 flex-1">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                {bot.name}
                {bot.connection?.status === "CONNECTED" && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 size={14} />
                    已连接
                  </span>
                )}
              </h3>
              <p className="mt-1 text-xs text-ink-3">
                {connectionLabel(bot.connection?.status)}
                {bot.connection?.paired
                  ? " · 已绑定本人账号"
                  : bot.connection?.status === "CONNECTED"
                    ? " · 待首次私聊配对"
                    : ""}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                <span className="text-[11px] text-ink-3">通知</span>
                {(bots.data.event_groups || DEFAULT_GROUPS).map((group) => {
                  const groupKeys = bots.data.supported_events.some((e) => e.group)
                    ? bots.data.supported_events
                        .filter((e) => e.group === group.key)
                        .map((e) => e.key)
                    : FALLBACK_KEYS[group.key] || [];
                  const active = groupKeys.some((key) =>
                    bot.events.includes(key),
                  );
                  return (
                    <span
                      key={group.key}
                      className={`rounded-full px-1.5 py-0.5 text-[11px] ${active ? "bg-accent/10 text-accent" : "border border-line text-ink-3/50"}`}
                    >
                      {group.label}
                    </span>
                  );
                })}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-3">
                {bot.description}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setActive(bot)}
            >
              {bot.connection?.status === "CONNECTED" ? "管理" : "连接"}
            </Button>
          </div>
        ))}
      </div>
      <CredentialsConfigModal
        bot={
          active
            ? bots.data.items.find((bot) => bot.bot_type === active.bot_type) ||
              active
            : null
        }
        open={!!active}
        events={bots.data.supported_events}
        onClose={() => setActive(null)}
        onSuccess={() => {
          void client.invalidateQueries({ queryKey: ["im-bots-settings"] });
          void client.invalidateQueries({ queryKey: ["im-deliveries"] });
        }}
      />
      <details
        className="rounded-lg border border-line p-4"
        aria-label="通知投递记录"
      >
        <summary className="cursor-pointer text-sm font-medium">
          通知投递记录
        </summary>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">通知投递记录</h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void deliveries.refetch()}
          >
            刷新
          </Button>
        </div>
        <p className="my-2 text-xs text-ink-3">
          失败后自动退避重试，最多 5
          次。平台接受消息后，请在接收端确认送达。待发{" "}
          {deliveries.data?.counts.PENDING || 0} · 失败{" "}
          {deliveries.data?.counts.FAILED || 0}
        </p>
        {deliveries.isError && (
          <p role="alert">{apiErrorMessage(deliveries.error)}</p>
        )}
        {deliveries.isPending && <Skeleton className="h-20" />}
        {deliveries.data?.items.length === 0 && (
          <p className="py-4 text-sm text-ink-3">
            暂无投递记录。启用通道并选择事件后，新事件将自动入队。
          </p>
        )}
        <div className="divide-y divide-line">
          {deliveries.data?.items.map((row) => (
            <div
              key={row.id}
              className="flex flex-wrap items-center gap-3 py-3 text-xs"
            >
              <div className="mr-auto">
                <p>
                  #{row.id} · {row.bot_type} ·{" "}
                  {bots.data.supported_events.find(
                    (e) => e.key === row.event_type,
                  )?.name || row.event_type}
                  {row.title ? ` · ${row.title}` : ""}
                  {row.work_id ? ` · 工作 #${row.work_id}` : ""}
                  {row.task_id ? ` · 任务 #${row.task_id}` : ""}
                  {row.approval_id ? ` · 审批 #${row.approval_id}` : ""}
                </p>
                <p className="mt-1 text-ink-3">
                  {new Date(
                    row.created_at + (row.created_at.endsWith("Z") ? "" : "Z"),
                  ).toLocaleString()}{" "}
                  · 已尝试 {row.attempts} 次
                  {row.last_error && ` · ${row.last_error}`}
                </p>
              </div>
              <span role="status">{statuses[row.status] || row.status}</span>
              {row.status === "FAILED" && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={retrying !== null}
                  onClick={() => void retry(row.id)}
                >
                  重新发送
                </Button>
              )}
            </div>
          ))}
        </div>
        {(deliveries.data?.total || 0) > 30 && (
          <div className="mt-3 flex items-center justify-end gap-3">
            <Button
              size="sm"
              variant="ghost"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - 30))}
            >
              上一页
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={offset + 30 >= (deliveries.data?.total || 0)}
              onClick={() => setOffset(offset + 30)}
            >
              下一页
            </Button>
          </div>
        )}
      </details>
    </section>
  );
}
