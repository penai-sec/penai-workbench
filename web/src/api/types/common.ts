export interface TokenUsage {
  prompt?: number;
  completion?: number;
  total?: number;
  cached_prompt?: number;
  cache_creation_prompt?: number;
  reasoning_completion?: number;
  provider_reported_total?: number;
  provider_total_mismatch_calls?: number;
  legacy_prompt_without_breakdown?: number;
  calls?: number;
}

// severity 配色统一引用 theme.ts 单一真相源（保留此导出名以兼容现有调用）。
// 严重度五色:与 src/ui/tokens.css 的深色主题 --sev-* 保持一致
export const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: "#ff6369",
  HIGH: "#ff8d4d",
  MEDIUM: "#f0c64b",
  LOW: "#4cc38a",
  INFO: "#7d88ff",
};
