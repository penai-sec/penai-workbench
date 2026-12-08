import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "./cn";
import { overlayCls, panelCls } from "./overlay";

const SIZES = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl", "2xl": "max-w-6xl", "full": "max-w-[1440px]" } as const;

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  size?: keyof typeof SIZES;
  footer?: ReactNode;
  children?: ReactNode;
}

export function Modal({ open, onOpenChange, title, description, size = "md", footer, children }: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlayCls} style={{ zIndex: "var(--z-modal, 70)" }} />
        <Dialog.Content
          style={{ zIndex: "var(--z-modal, 70)" }}
          className={cn(
            panelCls,
            SIZES[size],
            "fixed left-1/2 top-1/2 z-[70] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg data-[state=open]:animate-[penai-zoom-in_.16s_var(--ease-clean)]",
          )}
        >
          <div className="flex items-start gap-3 border-b border-line px-5 pb-3.5 pt-4">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-0.5 text-xs text-ink-3">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">弹窗详情内容</Dialog.Description>
              )}
            </div>
            <Dialog.Close
              className="rounded-sm p-1 text-ink-3 transition-colors hover:bg-hover hover:text-ink"
              aria-label="关闭"
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>
          {children && <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>}
          {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
