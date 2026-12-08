import api from "./client";

export type BotType = "wecom" | "wechat" | "feishu" | "qq" | "dingtalk";
export type ConfigMode = "native" | "webhook" | "application" | "gateway";
export interface ImBot {
  id: number;
  bot_type: BotType;
  name: string;
  description: string;
  config_mode: ConfigMode;
  enabled: boolean;
  is_configured: boolean;
  app_id: string;
  webhook_url: string;
  secret: string;
  has_secret: boolean;
  events: string[];
  extra_config: Record<string, unknown>;
  updated_at: string | null;
  connection?: {
    status: string;
    error: string;
    paired?: boolean;
    identity_id?: number;
    conversation_id?: number;
    heartbeat_at?: string;
  };
}
export interface SupportedEvent {
  key: string;
  name: string;
  description: string;
  group?: string;
}
export interface EventGroup {
  key: string;
  label: string;
}
export interface ImBotsResponse {
  items: ImBot[];
  supported_events: SupportedEvent[];
  event_groups?: EventGroup[];
}
export interface ImBotUpdatePayload {
  enabled?: boolean;
  config_mode?: ConfigMode;
  app_id?: string;
  secret?: string;
  webhook_url?: string;
  events?: string[];
  extra_config?: Record<string, unknown>;
}
export interface ImBotTestResponse {
  success: boolean;
  message: string;
}
export interface ImDelivery {
  id: number;
  bot_type: string;
  event_type: string;
  status: string;
  attempts: number;
  last_error: string;
  created_at: string;
  next_attempt_at: string;
  sent_at: string | null;
  title?: string;
  summary?: string;
  work_id?: number | null;
  task_id?: number | null;
  approval_kind?: string;
  approval_id?: number | null;
}
export const imBotsApi = {
  connect: async (type: string) =>
    (
      await api.post<{
        id: string;
        qr_code_value: string;
        expires_in: number;
        interval: number;
        status: string;
      }>(`/api/copilot/im-bots/${type}/connect`)
    ).data,
  poll: async (id: string, verifyCode?: string) =>
    (
      await api.post<{ status: string }>(
        `/api/copilot/im-bots/authorization/${id}`,
        { verify_code: verifyCode },
      )
    ).data,
  pair: async (type: string, code: string) =>
    api.post(`/api/copilot/im-bots/${type}/pair`, { code }),
  list: async (ctx?: AbortSignal | { signal?: AbortSignal }) => {
    const signal = ctx && "aborted" in ctx ? ctx : ctx?.signal;
    return (await api.get<ImBotsResponse>("/api/copilot/im-bots", { signal })).data;
  },
  update: async (type: string, payload: ImBotUpdatePayload) =>
    (await api.put<ImBot>(`/api/copilot/im-bots/${type}`, payload)).data,
  clear: async (type: string) =>
    (await api.post<ImBot>(`/api/copilot/im-bots/${type}/clear`)).data,
  test: async (type: string, payload: ImBotUpdatePayload) =>
    (
      await api.post<ImBotTestResponse>(
        `/api/copilot/im-bots/${type}/test`,
        payload,
      )
    ).data,
  deliveries: async (offset = 0, signal?: AbortSignal) =>
    (
      await api.get<{
        items: ImDelivery[];
        counts: Record<string, number>;
        total: number;
      }>("/api/copilot/im-bots/deliveries", { params: { offset, limit: 30 }, signal })
    ).data,
  retry: async (id: number) =>
    api.post(`/api/copilot/im-bots/deliveries/${id}/retry`),
};
