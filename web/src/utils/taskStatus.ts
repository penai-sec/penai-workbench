export const TERMINAL_TASK_STATUSES = new Set([
  "DONE",
  "GOAL_REACHED",
  "EXHAUSTED",
  "TIMEOUT",
  "FAILED",
  "CANCELLED",
]);

export function isTerminalTaskStatus(status?: string | null): boolean {
  return TERMINAL_TASK_STATUSES.has((status ?? "").toUpperCase());
}

export function isTaskRunning(status: string, processRunning: boolean): boolean {
  return !isTerminalTaskStatus(status) && processRunning;
}
