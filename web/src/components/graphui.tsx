// 图谱组件专用的浮层/选择器轻封装:避免在 reactflow 画布组件里引入完整 ui 桶。
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Popover } from "../ui";
import { Select } from "../ui";

// 点击弹层:受控 open,onOutsideClick 由 Radix 自带锚定处理。
export function SimplePopover({
  content,
  open,
  onOpenChange,
  placement = "top",
  className,
  children,
}: {
  content: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placement?: "top" | "right" | "bottom" | "left";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Content
        side={placement}
        sideOffset={8}
        className={`z-[70] max-h-80 w-72 overflow-y-auto rounded-md border border-line bg-overlay p-3 text-xs leading-relaxed text-ink-2 shadow-pop ${className ?? ""}`}
      >
        {content}
      </Popover.Content>
    </Popover.Root>
  );
}

export { SimpleSelect } from "../ui/SimpleSelect";
export { Tooltip } from "../ui/Tooltip";
export { Spinner } from "../ui/Spinner";
export { Select };

// 图谱场景的浅提示:纯展示文本,无交互。
export function GraphHint({ children }: { children: ReactNode }) {
  return <span className="text-[10.5px] text-[var(--text-3)]">{children}</span>;
}

// 供 AttackGraphOverview 的 Popover 内容挂 ref 使用(保留 api 兼容)。
export function useGraphPopover() {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => () => setOpen(false), []);
  return { ref, open, setOpen };
}
