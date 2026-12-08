import { useEffect, useState } from "react";

/**
 * 通用防抖值 Hook：当输入停止变化超过 delayMs 后再更新返回值。
 * 空字符串（清空搜索框）立即透传，保证一键清空零延迟响应。
 */
export function useDebouncedValue<T>(value: T, delayMs = 280): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    if (value === "" || delayMs <= 0) {
      setDebounced(value);
      return;
    }
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
