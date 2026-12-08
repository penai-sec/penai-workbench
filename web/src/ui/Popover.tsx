import * as RPopover from "@radix-ui/react-popover";
import { cn } from "./cn";

export const Popover = {
  Root: RPopover.Root,
  Trigger: RPopover.Trigger,
  Close: RPopover.Close,

  Content: ({ className, children, sideOffset = 6, ...props }: RPopover.PopoverContentProps) => (
    <RPopover.Portal>
      <RPopover.Content
        sideOffset={sideOffset}
        style={{ zIndex: "var(--z-popover, 80)", ...props.style }}
        className={cn(
          "z-[80] w-72 rounded-md border border-line bg-overlay p-3.5 shadow-pop outline-none data-[state=open]:animate-[penai-fade-in_.12s_ease-out]",
          className,
        )}
        {...props}
      >
        {children}
      </RPopover.Content>
    </RPopover.Portal>
  ),
};
