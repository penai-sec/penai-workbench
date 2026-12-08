import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { cn } from "./cn";

// 可拖拽双栏:N-day 排查、详情页主从布局等场景使用，支持窄屏自动响应式堆叠。
export function SplitView({
  left,
  right,
  initial = 50,
  minLeft = 220,
  minRight = 260,
  breakpoint = 768,
  className,
}: {
  left: ReactNode;
  right: ReactNode;
  /** 左栏初始占比(%) */
  initial?: number;
  minLeft?: number;
  minRight?: number;
  breakpoint?: number;
  className?: string;
}) {
  const [ratio, setRatio] = useState(initial);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    const checkWidth = () => {
      if (typeof window !== "undefined") {
        setIsNarrow(window.innerWidth < breakpoint);
      }
    };
    checkWidth();
    window.addEventListener("resize", checkWidth);
    return () => window.removeEventListener("resize", checkWidth);
  }, [breakpoint]);

  const onPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (isNarrow) return;
    event.preventDefault();
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
  }, [isNarrow]);

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!dragging.current || !containerRef.current || isNarrow) return;
      const rect = containerRef.current.getBoundingClientRect();
      let next = ((event.clientX - rect.left) / rect.width) * 100;
      next = Math.max(next, (minLeft / rect.width) * 100);
      next = Math.min(next, 100 - (minRight / rect.width) * 100);
      setRatio(Math.min(90, Math.max(10, next)));
    },
    [minLeft, minRight, isNarrow],
  );

  const onPointerUp = useCallback((event: PointerEvent<HTMLDivElement>) => {
    dragging.current = false;
    event.currentTarget.releasePointerCapture(event.pointerId);
  }, []);

  if (isNarrow) {
    return (
      <div ref={containerRef} className={cn("flex flex-col min-h-0 w-full overflow-y-auto divide-y divide-line", className)}>
        <div className="w-full shrink-0 min-h-[300px]">
          {left}
        </div>
        <div className="w-full min-h-[300px] flex-1">
          {right}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={cn("flex min-h-0 w-full", className)}>
      <div className="min-w-0 overflow-hidden" style={{ width: `${ratio}%` }}>
        {left}
      </div>
      <div
        role="separator"
        aria-orientation="vertical"
        className="relative w-px shrink-0 cursor-col-resize bg-line transition-colors after:absolute after:inset-y-0 after:-left-1.5 after:-right-1.5 after:content-[''] hover:bg-accent"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      />
      <div className="min-w-0 flex-1 overflow-hidden">{right}</div>
    </div>
  );
}
