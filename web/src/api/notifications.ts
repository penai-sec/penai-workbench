import api, { notifyAuthExpired } from "./client";

export interface NotificationItem {
  id: number;
  category: string;
  event_type: string;
  title: string;
  summary: string;
  detail_url: string;
  project_id: number | null;
  work_id: number | null;
  task_id: number | null;
  approval_kind: string | null;
  approval_id: number | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string | null;
}

export interface NotificationList {
  items: NotificationItem[];
  unread_count: number;
  total: number;
}

export interface PendingCounts {
  unread_notifications: number;
  operation_approvals: number;
  project_requests: number;
  human_interventions: number;
  total_approvals: number;
}

export const notificationsApi = {
  list: async (
    params: { unread_only?: boolean; limit?: number; offset?: number } = {},
    options?: { signal?: AbortSignal },
  ) => (await api.get<NotificationList>("/api/copilot/notifications", { params, signal: options?.signal })).data,
  markRead: async (id: number) =>
    (await api.post<{ success: boolean }>(`/api/copilot/notifications/${id}/read`)).data,
  markAllRead: async () =>
    (await api.post<{ success: boolean; updated: number }>("/api/copilot/notifications/read-all")).data,
  pendingCounts: async (options?: { signal?: AbortSignal }) =>
    (await api.get<PendingCounts>("/api/copilot/pending-counts", { signal: options?.signal })).data,
};

export async function watchNotifications(
  signal: AbortSignal,
  onEvent: (event: string, data: unknown) => void,
  onConnectionChange?: (connected: boolean) => void,
): Promise<void> {
  let delay = 1000;
  while (!signal.aborted) {
    try {
      const response = await fetch("/api/copilot/notifications/events", {
        credentials: "same-origin",
        signal,
        headers: { Accept: "text/event-stream" },
      });
      if (response.status === 401) {
        onConnectionChange?.(false);
        notifyAuthExpired();
        return;
      }
      if (response.status === 403) {
        onConnectionChange?.(false);
        return;
      }
      if (!response.ok || !response.body) throw new Error("通知流暂不可用");
      delay = 1000;
      onConnectionChange?.(true);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (!signal.aborted) {
        const { value, done } = await reader.read();
        buffer = (buffer + decoder.decode(value, { stream: !done })).split("\r\n").join("\n");
        let boundary = buffer.indexOf("\n\n");
        while (boundary >= 0) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const lines = block.split("\n");
          const event = lines.find((line) => line.startsWith("event:"))?.slice(6).trim();
          if (event) {
            const raw = lines
              .filter((line) => line.startsWith("data:"))
              .map((line) => line.slice(5).trimStart())
              .join("\n");
            try {
              onEvent(event, raw ? JSON.parse(raw) : {});
            } catch {
              onEvent(event, {});
            }
          }
          boundary = buffer.indexOf("\n\n");
        }
        if (done) break;
      }
    } catch (error) {
      onConnectionChange?.(false);
      if (signal.aborted) return;
      if (error instanceof Error && error.name === "AbortError") return;
    }
    onConnectionChange?.(false);
    await new Promise<void>((resolve) => {
      const finish = () => {
        signal.removeEventListener("abort", finish);
        resolve();
      };
      const timer = window.setTimeout(finish, delay);
      signal.addEventListener(
        "abort",
        () => {
          window.clearTimeout(timer);
          finish();
        },
        { once: true },
      );
    });
    delay = Math.min(delay * 2, 15000);
  }
}
