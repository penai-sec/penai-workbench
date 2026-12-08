import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "./cn";
import { overlayCls, panelCls } from "./overlay";

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  side?: "right" | "left";
  /** 数字按 px,字符串原样使用(如 "980px") */
  width?: number | string;
  footer?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function Drawer({ open, onOpenChange, title, description, side = "right", width = 720, footer, className, children }: DrawerProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlayCls} style={{ zIndex: "var(--z-drawer, 60)" }} />
        <Dialog.Content
          style={{ maxWidth: width, zIndex: "var(--z-drawer, 60)" }}
          className={cn(
            panelCls,
            className,
            "fixed inset-y-0 z-[60] flex w-screen flex-col",
            side === "right"
              ? "right-0 border-l data-[state=open]:animate-[penai-slide-right_.18s_var(--ease-clean)]"
              : "left-0 border-r data-[state=open]:animate-[penai-slide-left_.18s_var(--ease-clean)]",
          )}
        >
          <div className="flex items-start gap-3 border-b border-line px-5 pb-3.5 pt-4">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-0.5 text-xs text-ink-3">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">抽屉详情面板</Dialog.Description>
              )}
            </div>
            <Dialog.Close
              className="rounded-sm p-1 text-ink-3 transition-colors hover:bg-hover hover:text-ink"
              aria-label="关闭"
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
