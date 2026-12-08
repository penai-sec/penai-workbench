import * as RSelect from "@radix-ui/react-select";
import { forwardRef, type SelectHTMLAttributes } from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "./cn";

export interface NativeSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

/**
 * 遵循设计系统视觉令牌的原生 <select> 封装：
 * 保持原生 option 与测试可访问性语义，同时统一边框、圆角、高度、右侧箭头与明暗主题色。
 */
export const NativeSelect = forwardRef<HTMLSelectElement, NativeSelectProps>(function NativeSelect(
  { className, wrapperClassName, children, ...props },
  ref,
) {
  return (
    <div className={cn("relative inline-flex min-w-0 items-center", wrapperClassName)}>
      <select
        ref={ref}
        className={cn(
          "h-8.5 w-full cursor-pointer appearance-none rounded-sm border border-line-strong bg-elevated pl-2.5 pr-7 text-[13px] text-ink outline-none transition focus:border-accent focus:ring-3 focus:ring-accent-soft disabled:cursor-not-allowed disabled:opacity-45",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-3.5 text-ink-3" aria-hidden="true" />
    </div>
  );
});

// 触发器宽度默认跟随内容,配合 --radix-select-trigger-width 让弹层对齐触发器。
export const Select = {
  Root: RSelect.Root,
  Group: RSelect.Group,
  Value: RSelect.Value,
  ItemText: RSelect.ItemText,

  Trigger: forwardRef<HTMLButtonElement, RSelect.SelectTriggerProps>(function Trigger(
    { className, children, ...props },
    ref,
  ) {
    return (
      <RSelect.Trigger
        ref={ref}
        className={cn(
          "flex h-8.5 min-w-0 items-center justify-between gap-2 rounded-sm border border-line-strong bg-elevated px-2.5 text-[13px] text-ink outline-none transition focus:border-accent focus:ring-3 focus:ring-accent-soft disabled:cursor-not-allowed disabled:opacity-45 data-[placeholder]:text-ink-3 [&>span]:truncate",
          className,
        )}
        {...props}
      >
        {children}
        <RSelect.Icon>
          <ChevronDown className="size-3.5 shrink-0 text-ink-3" />
        </RSelect.Icon>
      </RSelect.Trigger>
    );
  }),

  Content: ({ className, children, ...props }: RSelect.SelectContentProps) => (
    <RSelect.Portal>
      <RSelect.Content
        position="popper"
        sideOffset={5}
        style={{ zIndex: "var(--z-popover, 80)", ...props.style }}
        className={cn(
          "z-[80] max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md border border-line bg-overlay py-1 shadow-pop data-[state=open]:animate-[penai-fade-in_.12s_ease-out]",
          className,
        )}
        {...props}
      >
        <RSelect.ScrollUpButton className="flex h-6 items-center justify-center text-ink-3">
          <ChevronUp className="size-3.5" />
        </RSelect.ScrollUpButton>
        <RSelect.Viewport className="p-1">{children}</RSelect.Viewport>
        <RSelect.ScrollDownButton className="flex h-6 items-center justify-center text-ink-3">
          <ChevronDown className="size-3.5" />
        </RSelect.ScrollDownButton>
      </RSelect.Content>
    </RSelect.Portal>
  ),

  Item: forwardRef<HTMLDivElement, RSelect.SelectItemProps>(function Item({ className, children, ...props }, ref) {
    return (
      <RSelect.Item
        ref={ref}
        className={cn(
          "relative flex cursor-pointer select-none items-center rounded-sm py-1.5 pl-7 pr-2.5 text-[13px] text-ink-2 outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-45 data-[highlighted]:bg-hover data-[highlighted]:text-ink data-[state=checked]:text-accent",
          className,
        )}
        {...props}
      >
        <RSelect.ItemIndicator className="absolute left-2 flex">
          <Check className="size-3.5" />
        </RSelect.ItemIndicator>
        <RSelect.ItemText>{children}</RSelect.ItemText>
      </RSelect.Item>
    );
  }),

  Label: ({ className, ...props }: RSelect.SelectLabelProps) => (
    <RSelect.Label className={cn("px-2 py-1.5 text-[11px] text-ink-3", className)} {...props} />
  ),

  Separator: ({ className, ...props }: RSelect.SelectSeparatorProps) => (
    <RSelect.Separator className={cn("-mx-1 my-1 h-px bg-line", className)} {...props} />
  ),
};
