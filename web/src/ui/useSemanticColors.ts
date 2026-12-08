import { useLayoutEffect, useState } from "react";
import { useTheme } from "./theme";

export interface SemanticColors {
  accent: string;
  ok: string;
  warn: string;
  danger: string;
  idle: string;
  grid: string;
  axis: string;
  sev: Record<"CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO", string>;
}

const FALLBACK_COLORS: SemanticColors = {
  accent: "#4d5cf5",
  ok: "#1f7a4d",
  warn: "#93700a",
  danger: "#d3383f",
  idle: "#7c8494",
  grid: "rgba(18, 22, 33, 0.1)",
  axis: "#78808f",
  sev: {
    CRITICAL: "#d3383f",
    HIGH: "#d05c12",
    MEDIUM: "#93700a",
    LOW: "#1f7a4d",
    INFO: "#3b82f6",
  },
};

function readSemanticColors(): SemanticColors {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return FALLBACK_COLORS;
  }
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    accent: read("--accent", FALLBACK_COLORS.accent),
    ok: read("--ok", FALLBACK_COLORS.ok),
    warn: read("--warn", FALLBACK_COLORS.warn),
    danger: read("--danger", FALLBACK_COLORS.danger),
    idle: read("--idle", FALLBACK_COLORS.idle),
    grid: read("--border", FALLBACK_COLORS.grid),
    axis: read("--text-3", FALLBACK_COLORS.axis),
    sev: {
      CRITICAL: read("--sev-critical", FALLBACK_COLORS.sev.CRITICAL),
      HIGH: read("--sev-high", FALLBACK_COLORS.sev.HIGH),
      MEDIUM: read("--sev-medium", FALLBACK_COLORS.sev.MEDIUM),
      LOW: read("--sev-low", FALLBACK_COLORS.sev.LOW),
      INFO: read("--sev-info", FALLBACK_COLORS.sev.INFO),
    },
  };
}

/**
 * 在 commit 后同步读取运行时 CSS 语义变量，确保切换明暗主题或强调色后图表与 Canvas 颜色立即同步。
 */
export function useSemanticColors(): SemanticColors {
  const { effective, accent } = useTheme();
  const [colors, setColors] = useState<SemanticColors>(() => readSemanticColors());

  useLayoutEffect(() => {
    setColors(readSemanticColors());
  }, [effective, accent]);

  return colors;
}
