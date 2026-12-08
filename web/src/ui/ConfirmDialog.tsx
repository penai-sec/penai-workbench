import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { cn } from "./cn";
import { overlayCls, panelCls } from "./overlay";
import { buttonVariants } from "./Button";

export interface ConfirmOptions {
  title: string;
  description?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

interface PendingConfirm extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

// 全站唯一确认交互入口（FIFO 队列模式，支持并发触发而不丢失前序 Promise）。
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<PendingConfirm[]>([]);
  const confirmedRef = useRef(false);
  const current = queue[0] ?? null;

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setQueue((prev) => [...prev, { ...options, resolve }]);
      }),
    [],
  );

  const settle = (confirmed: boolean) => {
    setQueue((prev) => {
      const [head, ...rest] = prev;
      head?.resolve(confirmed);
      return rest;
    });
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AlertDialog.Root
        open={!!current}
        onOpenChange={(open) => {
          if (!open) {
            // AlertDialog.Action 在触发 onClick 后还会同步调用 onOpenChange(false)，避免误把队列中的下一项直接取消。
            if (confirmedRef.current) {
              confirmedRef.current = false;
              return;
            }
            settle(false);
          }
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className={overlayCls} style={{ zIndex: "var(--z-confirm, 90)" }} />
          <AlertDialog.Content
            aria-describedby={current?.description ? undefined : undefined}
            style={{ zIndex: "var(--z-confirm, 90)" }}
            className={cn(
              panelCls,
              "fixed left-1/2 top-1/2 z-[90] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg p-5 data-[state=open]:animate-[penai-zoom-in_.16s_var(--ease-clean)]",
            )}
          >
            <AlertDialog.Title className="text-[15px] font-semibold text-ink">{current?.title}</AlertDialog.Title>
            {current?.description ? (
              <AlertDialog.Description asChild={typeof current.description !== "string"} className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
                {typeof current.description === "string" ? current.description : <div>{current.description}</div>}
              </AlertDialog.Description>
            ) : (
              <AlertDialog.Description className="sr-only">请确认是否执行此操作</AlertDialog.Description>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <AlertDialog.Cancel className={cn(buttonVariants({ variant: "ghost" }))}>
                {current?.cancelText ?? "取消"}
              </AlertDialog.Cancel>
              <AlertDialog.Action
                className={cn(buttonVariants({ variant: current?.danger ? "danger" : "primary" }))}
                onClick={() => {
                  confirmedRef.current = true;
                  settle(true);
                  queueMicrotask(() => {
                    confirmedRef.current = false;
                  });
                }}
              >
                {current?.confirmText ?? "确认"}
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used within ConfirmProvider");
  return ctx;
}

export function useOptionalConfirm() {
  return useContext(ConfirmContext);
}
