import * as DDM from "@radix-ui/react-dropdown-menu";
import { forwardRef } from "react";
import { cn } from "./cn";

export const DropdownMenu = {
  Root: DDM.Root,
  Group: DDM.Group,
  RadioGroup: DDM.RadioGroup,
  Sub: DDM.Sub,
  Trigger: DDM.Trigger,

  Content: ({ className, children, sideOffset = 5, ...props }: DDM.DropdownMenuContentProps) => (
    <DDM.Portal>
      <DDM.Content
        sideOffset={sideOffset}
        style={{ zIndex: "var(--z-popover, 80)", ...props.style }}
        className={cn(
          "z-[80] min-w-40 overflow-hidden rounded-md border border-line bg-overlay p-1 shadow-pop data-[state=open]:animate-[penai-fade-in_.12s_ease-out]",
          className,
        )}
        {...props}
      >
        {children}
      </DDM.Content>
    </DDM.Portal>
  ),

  Item: forwardRef<HTMLDivElement, DDM.DropdownMenuItemProps & { destructive?: boolean }>(function Item(
    { className, destructive, ...props },
    ref,
  ) {
    return (
      <DDM.Item
        ref={ref}
        className={cn(
          "flex cursor-pointer select-none items-center gap-2 rounded-sm px-2.5 py-1.5 text-[13px] text-ink-2 outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-45 data-[highlighted]:bg-hover data-[highlighted]:text-ink [&_svg]:size-3.5 [&_svg]:shrink-0",
          destructive && "text-danger data-[highlighted]:bg-sev-critical/12 data-[highlighted]:text-danger",
          className,
        )}
        {...props}
      />
    );
  }),

  Label: ({ className, ...props }: DDM.DropdownMenuLabelProps) => (
    <DDM.Label className={cn("px-2.5 py-1.5 text-[11px] text-ink-3", className)} {...props} />
  ),

  Separator: ({ className, ...props }: DDM.DropdownMenuSeparatorProps) => (
    <DDM.Separator className={cn("-mx-1 my-1 h-px bg-line", className)} {...props} />
  ),
};
