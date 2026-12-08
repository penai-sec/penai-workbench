/**
 * unknown 值的安全取值 helper：替代散落各处的裸 `as any` / `as Record<string, any>`。
 */

/** 把 unknown 收窄成可安全取值的普通对象（非 null、非数组）。 */
export function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** 从 unknown 中取出非空字符串。 */
export function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

/** 从 unknown 中取出有限数字。 */
export function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
