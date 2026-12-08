import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

interface ResizablePaneOptions {
  storageKey: string;
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
  side: "left" | "right";
  disabled?: boolean;
}

function clampWidth(value: number, min: number, max: number) {
  const viewportCap =
    typeof window !== "undefined" && window.innerWidth > 0
      ? Math.max(min, window.innerWidth - 420)
      : max;
  const effectiveMax = Math.min(max, viewportCap);
  return Math.round(Math.min(effectiveMax, Math.max(min, value)));
}

function readStoredWidth(storageKey: string, defaultWidth: number, minWidth: number, maxWidth: number) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return clampWidth(defaultWidth, minWidth, maxWidth);
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return clampWidth(parsed, minWidth, maxWidth);
    }
  } catch {
    // 忽略受限存储环境
  }
  return clampWidth(defaultWidth, minWidth, maxWidth);
}

function persistWidth(storageKey: string, width: number) {
  try {
    localStorage.setItem(storageKey, String(width));
  } catch {
    // 忽略受限存储环境
  }
}

export function useResizablePane({
  storageKey,
  defaultWidth,
  minWidth,
  maxWidth,
  side,
  disabled = false,
}: ResizablePaneOptions) {
  const [width, setWidth] = useState(() =>
    readStoredWidth(storageKey, defaultWidth, minWidth, maxWidth),
  );
  const [resizing, setResizing] = useState(false);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const latestWidthRef = useRef(width);
  latestWidthRef.current = width;

  useEffect(() => {
    const onResize = () => {
      setWidth((prev) => clampWidth(prev, minWidth, maxWidth));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [minWidth, maxWidth]);

  useEffect(() => {
    if (!resizing) return;
    document.body.dataset.resizingPane = "true";
    return () => {
      delete document.body.dataset.resizingPane;
    };
  }, [resizing]);

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (disabled || event.button !== 0) return;
      event.preventDefault();
      dragRef.current = { startX: event.clientX, startWidth: latestWidthRef.current };
      setResizing(true);
      if (typeof event.currentTarget.setPointerCapture === "function") {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // 忽略合成事件下无激活指针的异常
        }
      }
    },
    [disabled],
  );

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || disabled) return;
      const delta = side === "left" ? event.clientX - drag.startX : drag.startX - event.clientX;
      const next = clampWidth(drag.startWidth + delta, minWidth, maxWidth);
      latestWidthRef.current = next;
      setWidth(next);
    },
    [disabled, side, minWidth, maxWidth],
  );

  const finishDrag = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setResizing(false);
      persistWidth(storageKey, latestWidthRef.current);
      if (
        typeof event.currentTarget.hasPointerCapture === "function" &&
        event.currentTarget.hasPointerCapture(event.pointerId)
      ) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [storageKey],
  );

  const reset = useCallback(() => {
    const next = clampWidth(defaultWidth, minWidth, maxWidth);
    latestWidthRef.current = next;
    setWidth(next);
    persistWidth(storageKey, next);
  }, [defaultWidth, minWidth, maxWidth, storageKey]);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const step = 16;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        const delta = side === "left" ? -step : step;
        const next = clampWidth(latestWidthRef.current + delta, minWidth, maxWidth);
        latestWidthRef.current = next;
        setWidth(next);
        persistWidth(storageKey, next);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        const delta = side === "left" ? step : -step;
        const next = clampWidth(latestWidthRef.current + delta, minWidth, maxWidth);
        latestWidthRef.current = next;
        setWidth(next);
        persistWidth(storageKey, next);
      } else if (event.key === "Home") {
        event.preventDefault();
        reset();
      }
    },
    [disabled, side, minWidth, maxWidth, storageKey, reset],
  );

  return {
    width,
    minWidth,
    maxWidth,
    resizing,
    resizerProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
      onDoubleClick: reset,
      onKeyDown,
    },
  };
}
