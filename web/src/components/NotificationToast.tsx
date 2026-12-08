import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import type { NotificationItem } from "../api/notifications";
import { fmtTime } from "../ui/format";

export type NotificationToastTone = "accent" | "warn" | "ok" | "danger";

export interface NotificationPopupPolicy {
  badge: string;
  actionLabel: string;
  tone: NotificationToastTone;
  duration: number;
}

const TONE_STYLES: Record<
  NotificationToastTone,
  { bar: string; iconWrap: string; badge: string; actionBtn: string }
> = {
  accent: {
    bar: "bg-[var(--accent)]",
    iconWrap: "bg-[var(--accent-soft)] text-[var(--accent)]",
    badge: "bg-[var(--accent-soft)] text-[var(--accent)]",
    actionBtn: "bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)]",
  },
  warn: {
    bar: "bg-[var(--warn)]",
    iconWrap: "bg-[color-mix(in_srgb,var(--warn)_14%,transparent)] text-[var(--warn)]",
    badge: "bg-[color-mix(in_srgb,var(--warn)_14%,transparent)] text-[var(--warn)]",
    actionBtn: "bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)]",
  },
  ok: {
    bar: "bg-[var(--ok)]",
    iconWrap: "bg-[color-mix(in_srgb,var(--ok)_14%,transparent)] text-[var(--ok)]",
    badge: "bg-[color-mix(in_srgb,var(--ok)_14%,transparent)] text-[var(--ok)]",
    actionBtn: "bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)]",
  },
  danger: {
    bar: "bg-[var(--danger)]",
    iconWrap: "bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] text-[var(--danger)]",
    badge: "bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] text-[var(--danger)]",
    actionBtn: "bg-[var(--danger)] text-white hover:opacity-90",
  },
};

const EVENT_ICONS: Record<string, LucideIcon> = {
  project_request: ShieldCheck,
  approval_pending: ShieldAlert,
  human_intervention_pending: UserCheck,
  copilot_action_pending: Sparkles,
  budget_paused: AlertTriangle,
  run_attention: AlertCircle,
};

/**
 * 清洗通知正文中的简单 Markdown 标记与多余空白，避免弹窗与收件箱出现原始星号或反引号。
 */
export function formatNotificationSummary(raw: string): string {
  return (raw || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s*\n+\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * 严格按关键节点返回弹窗策略；非关键事件返回 null，仅进入站内收件箱并更新角标。
 */
export function getNotificationPopupPolicy(item: NotificationItem): NotificationPopupPolicy | null {
  switch (item.event_type) {
    case "project_request":
      return { badge: "待审批", actionLabel: "去审批", tone: "accent", duration: 12000 };
    case "approval_pending":
      return { badge: "高危审批", actionLabel: "去审批", tone: "warn", duration: 12000 };
    case "human_intervention_pending":
      return { badge: "人工协助", actionLabel: "去处理", tone: "warn", duration: 12000 };
    case "copilot_action_pending":
      return { badge: "待确认", actionLabel: "去确认", tone: "accent", duration: 12000 };
    case "work_terminal": {
      const text = `${item.title} ${item.summary}`;
      const isFailure = /失败|异常|停止|FAILED|CANCELLED/i.test(text);
      return isFailure
        ? { badge: "执行异常", actionLabel: "查看详情", tone: "danger", duration: 10000 }
        : { badge: "任务完成", actionLabel: "查看成果", tone: "ok", duration: 8000 };
    }
    case "task_terminal": {
      const text = `${item.title} ${item.summary}`;
      const isFailure = /失败|异常|超时|中断|FAILED|ERROR|TIMEOUT|INTERRUPTED/i.test(text);
      return isFailure
        ? { badge: "任务异常", actionLabel: "查看详情", tone: "danger", duration: 10000 }
        : { badge: "任务完成", actionLabel: "查看详情", tone: "ok", duration: 8000 };
    }
    case "budget_paused":
      return { badge: "额度受限", actionLabel: "去处理", tone: "warn", duration: 10000 };
    case "run_attention":
      return { badge: "需要关注", actionLabel: "去查看", tone: "danger", duration: 10000 };
    default:
      return null;
  }
}

export function NotificationToastCard({
  item,
  policy,
  onAction,
  onDismiss,
}: {
  item: NotificationItem;
  policy: NotificationPopupPolicy;
  onAction: () => void;
  onDismiss: () => void;
}) {
  const toneStyle = TONE_STYLES[policy.tone];
  const Icon =
    EVENT_ICONS[item.event_type] ??
    (policy.tone === "danger" ? AlertCircle : CheckCircle2);
  const summary = formatNotificationSummary(item.summary);
  const timeText = item.created_at ? fmtTime(item.created_at) : "刚刚";

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative flex w-[min(368px,calc(100vw-24px))] overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-overlay)] text-[var(--text-1)] shadow-[var(--shadow-2)]"
    >
      <div className={`w-[3px] shrink-0 ${toneStyle.bar}`} aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2.5 px-3.5 pt-3 pb-2.5">
          <span
            className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md ${toneStyle.iconWrap}`}
            aria-hidden="true"
          >
            <Icon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10.5px] font-semibold leading-none ${toneStyle.badge}`}
                >
                  {policy.badge}
                </span>
                <h4 className="truncate text-[13.5px] font-semibold leading-snug text-[var(--text-1)]">
                  {item.title}
                </h4>
              </div>
              <button
                type="button"
                aria-label="关闭提醒"
                onClick={onDismiss}
                className="-mr-1 -mt-0.5 flex size-6 shrink-0 items-center justify-center rounded text-[var(--text-3)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--text-1)]"
              >
                <X className="size-3.5" />
              </button>
            </div>
            {summary && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-2)]">
                {summary}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2">
          <span className="text-[11px] text-[var(--text-3)] tabular-nums">{timeText}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-md px-2.5 py-1 text-[11.5px] font-medium text-[var(--text-2)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--text-1)]"
            >
              稍后处理
            </button>
            <button
              type="button"
              onClick={onAction}
              className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${toneStyle.actionBtn}`}
            >
              {policy.actionLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
