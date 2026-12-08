import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { LogRec } from "../api/types";

export interface TaskSnapshotEvent {
  task_id: number;
  status: string;
  findings_count: number;
  has_report: boolean;
  last_log_id: number;
}

interface UseTaskEventStreamOptions {
  taskId: number;
  enabled?: boolean;
  onLogs?: (items: LogRec[]) => void;
}

/**
 * 订阅 `/api/tasks/{taskId}/events` SSE 实时事件流：
 * - 运行态建立单连接实时推送，收到状态/成果变更时自动刷新 React Query 与活跃子面板；
 * - 任务进入终态（收到 `done` 事件）或 `enabled=false` 时自动关闭连接，杜绝无效长连与轮询；
 * - 在不支持 EventSource 的测试环境（JSDOM）中安全降级。
 */
export function useTaskEventStream({ taskId, enabled = true, onLogs }: UseTaskEventStreamOptions) {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const onLogsRef = useRef(onLogs);
  onLogsRef.current = onLogs;
  const lastLogIdRef = useRef(0);

  useEffect(() => {
    lastLogIdRef.current = 0;
  }, [taskId]);

  useEffect(() => {
    if (!enabled || !Number.isFinite(taskId) || taskId <= 0 || typeof EventSource === "undefined") {
      setConnected(false);
      return;
    }

    let closedByClient = false;
    const query = lastLogIdRef.current > 0
      ? `after_log_id=${lastLogIdRef.current}`
      : "tail=1";
    const source = new EventSource(`/api/tasks/${taskId}/events?${query}`, { withCredentials: true });

    source.onopen = () => {
      if (!closedByClient) setConnected(true);
    };

    const invalidateTaskViews = () => {
      void queryClient.invalidateQueries({ queryKey: ["task", taskId] });
      void queryClient.invalidateQueries({ queryKey: ["task-tunnels", taskId] });
      void queryClient.invalidateQueries({ queryKey: ["task-findings", taskId] });
      void queryClient.invalidateQueries({ queryKey: ["task-vulns", taskId] });
      void queryClient.invalidateQueries({ queryKey: ["task-agents", taskId] });
      void queryClient.invalidateQueries({ queryKey: ["task-intents", taskId] });
      void queryClient.invalidateQueries({ queryKey: ["task-trace", taskId] });
      void queryClient.invalidateQueries({ queryKey: ["attack-graph"] });
    };

    const handleSnapshot = (event: MessageEvent) => {
      try {
        const payload = JSON.parse(event.data) as TaskSnapshotEvent;
        if (typeof payload.last_log_id === "number" && payload.last_log_id > lastLogIdRef.current) {
          lastLogIdRef.current = payload.last_log_id;
        }
        invalidateTaskViews();
        window.dispatchEvent(new CustomEvent("penai:task-refresh", { detail: payload }));
      } catch {
        // 忽略格式异常帧
      }
    };

    const handleLogs = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(event.data) as { task_id: number; items: LogRec[] };
        if (Array.isArray(parsed.items) && parsed.items.length > 0) {
          const maxId = parsed.items[parsed.items.length - 1]?.id;
          if (typeof maxId === "number" && maxId > lastLogIdRef.current) {
            lastLogIdRef.current = maxId;
          }
          onLogsRef.current?.(parsed.items);
          window.dispatchEvent(new CustomEvent("penai:task-logs", { detail: parsed }));
        }
      } catch {
        // 忽略异常日志帧
      }
    };

    const handleDone = () => {
      invalidateTaskViews();
      window.dispatchEvent(new CustomEvent("penai:task-refresh", { detail: { task_id: taskId } }));
      closedByClient = true;
      setConnected(false);
      source.close();
    };

    source.addEventListener("snapshot", handleSnapshot as EventListener);
    source.addEventListener("logs", handleLogs as EventListener);
    source.addEventListener("done", handleDone as EventListener);
    source.onerror = () => {
      setConnected(false);
    };

    return () => {
      closedByClient = true;
      setConnected(false);
      source.close();
    };
  }, [taskId, enabled, queryClient]);

  return { connected };
}
