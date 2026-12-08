import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, KeyRound, ShieldAlert, X } from "lucide-react";
import { apiErrorMessage } from "../api/errors";
import {
  interventionsApi,
  type HumanInterventionItem,
} from "../api/operationApprovals";
import { LIVE } from "../ui/query";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  NativeSelect,
  Skeleton,
  StatusPill,
  Textarea,
  fmtTime,
  toast,
} from "../ui";

const INTERVENTION_TONES: Record<string, "wait" | "ok" | "idle"> = {
  PENDING: "wait",
  RESOLVED: "ok",
  CANCELLED: "idle",
};

const INTERVENTION_LABELS: Record<string, string> = {
  PENDING: "等待人工介入",
  RESOLVED: "已提交恢复",
  CANCELLED: "已终止",
};

export default function HumanInterventionPanel({
  initialId,
  compact = false,
}: {
  initialId?: number;
  compact?: boolean;
}) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("PENDING");
  const [selectedId, setSelectedId] = useState<number | undefined>(initialId);
  const [answer, setAnswer] = useState("");
  const [otp, setOtp] = useState("");
  const [cookie, setCookie] = useState("");
  const [bearer, setBearer] = useState("");

  useEffect(() => {
    if (initialId) setSelectedId(initialId);
  }, [initialId]);

  const listQuery = useQuery({
    queryKey: ["human-interventions", statusFilter],
    queryFn: () => interventionsApi.listGlobal({ status: statusFilter }),
    refetchInterval: LIVE.normal,
  });

  const rows: HumanInterventionItem[] = listQuery.data ?? [];
  const selected = rows.find((r) => r.id === selectedId) ?? rows[0];

  const resolveMutation = useMutation({
    mutationFn: ({ id, cancel }: { id: number; cancel: boolean }) =>
      interventionsApi.resolve(id, {
        answer: answer.trim() || undefined,
        otp: otp.trim() || undefined,
        session_cookie: cookie.trim() || undefined,
        bearer_token: bearer.trim() || undefined,
        cancel,
      }),
    onSuccess: (res) => {
      toast.success(
        res.status === "CANCELLED"
          ? "已中止该人工介入请求"
          : `已提交人工结果，任务 #${res.task_id} 已唤醒继续执行`,
      );
      setAnswer("");
      setOtp("");
      setCookie("");
      setBearer("");
      void queryClient.invalidateQueries({ queryKey: ["human-interventions"] });
      void queryClient.invalidateQueries({ queryKey: ["secops-cockpit"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications", "pending-counts"] });
    },
    onError: (cause) => {
      toast.error(apiErrorMessage(cause, "人工协助提交失败"));
    },
  });

  return (
    <div className="space-y-4" data-testid="human-intervention-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-ink-2">
          当自动化探针触发图形验证码、短信 OTP、双因素登录或关键业务人工确认时，任务会暂停并推送至此。
        </div>
        <NativeSelect
          aria-label="介入状态筛选"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="PENDING">待处理 (PENDING)</option>
          <option value="RESOLVED">已恢复 (RESOLVED)</option>
          <option value="ALL">全部记录</option>
        </NativeSelect>
      </div>

      {listQuery.isPending && <Skeleton className="h-32" />}
      {listQuery.isError && (
        <ErrorState
          title="人工协助队列加载失败"
          message={apiErrorMessage(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      )}

      {!listQuery.isPending && !listQuery.isError && rows.length === 0 && (
        <EmptyState
          icon={ShieldAlert}
          title="暂无等待人工协助的任务"
          description="任务若在验证码或登录凭据阶段暂停，会实时出现在本列表并推送通知。"
          dashed={false}
        />
      )}

      {rows.length > 0 && (
        <div className={`grid gap-4 ${compact ? "grid-cols-1" : "xl:grid-cols-[minmax(0,1fr)_minmax(340px,420px)]"}`}>
          <div className="divide-y divide-line overflow-hidden rounded-md border border-line bg-surface">
            {rows.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected?.id === item.id}
                onClick={() => setSelectedId(item.id)}
                className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-hover ${selected?.id === item.id ? "bg-accent-soft" : ""}`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">
                    <KeyRound className="mr-1.5 inline size-3.5 text-warn" />
                    任务 #{item.task_id} · {item.kind}
                    <span className="ml-2 font-mono text-xs text-ink-3">#{item.id}</span>
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-ink-2">{item.prompt}</p>
                  {item.target_url && (
                    <p className="mt-1 truncate font-mono text-[11px] text-ink-3">{item.target_url}</p>
                  )}
                </div>
                <StatusPill
                  tone={INTERVENTION_TONES[item.status] ?? "idle"}
                  label={INTERVENTION_LABELS[item.status] ?? item.status}
                  pulse={false}
                />
              </button>
            ))}
          </div>

          {selected && (
            <aside className="space-y-3 rounded-md border border-line bg-surface p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">
                  处置协助请求 #{selected.id}
                </h3>
                <span className="text-xs text-ink-3">{fmtTime(selected.created_at)}</span>
              </div>
              <p className="rounded-sm border border-line bg-canvas p-2.5 text-xs leading-relaxed text-ink">
                {selected.prompt}
              </p>
              {selected.target_url && (
                <p className="break-all font-mono text-[11px] text-ink-3">
                  目标位置: {selected.target_url}
                </p>
              )}

              {selected.status === "PENDING" ? (
                <div className="space-y-2.5 pt-1">
                  <Field label="验证码 / 确认回复">
                    <Input
                      aria-label="人工回复或验证码"
                      placeholder="输入图形验证码结果或人工确认说明"
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                    />
                  </Field>
                  <Field label="短信 / TOTP 动态口令 (可选)">
                    <Input
                      aria-label="动态口令 OTP"
                      placeholder="6位动态验证码"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                    />
                  </Field>
                  <Field label="新 Cookie (可选，回注凭据库)">
                    <Textarea
                      rows={2}
                      aria-label="回注 Cookie"
                      placeholder="SESSION=..."
                      value={cookie}
                      onChange={(e) => setCookie(e.target.value)}
                    />
                  </Field>
                  <Field label="新 Bearer Token (可选)">
                    <Input
                      aria-label="回注 Bearer Token"
                      placeholder="eyJ..."
                      value={bearer}
                      onChange={(e) => setBearer(e.target.value)}
                    />
                  </Field>
                  <div className="flex gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={resolveMutation.isPending || (!answer.trim() && !otp.trim() && !cookie.trim() && !bearer.trim())}
                      onClick={() => resolveMutation.mutate({ id: selected.id, cancel: false })}
                    >
                      <Check className="size-3.5" />
                      提交并唤醒任务
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={resolveMutation.isPending}
                      onClick={() => resolveMutation.mutate({ id: selected.id, cancel: true })}
                    >
                      <X className="size-3.5" />
                      跳过/中止
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-ink-3">
                  该请求已处理（{INTERVENTION_LABELS[selected.status] ?? selected.status}）
                  {selected.resolved_at ? ` · ${fmtTime(selected.resolved_at)}` : ""}。
                </p>
              )}
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
