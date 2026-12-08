import * as RTooltip from "@radix-ui/react-tooltip";
import { createContext, useContext, type ReactElement, type ReactNode } from "react";

const HasTooltipProviderContext = createContext(false);

export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <HasTooltipProviderContext.Provider value={true}>
      <RTooltip.Provider delayDuration={200}>{children}</RTooltip.Provider>
    </HasTooltipProviderContext.Provider>
  );
}

export function Tooltip({
  content,
  children,
  side = "top",
}: {
  content: ReactNode;
  children: ReactElement;
  side?: "top" | "right" | "bottom" | "left";
}) {
  const hasRootProvider = useContext(HasTooltipProviderContext);
  if (!content) return children;
  const root = (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content
          side={side}
          sideOffset={6}
          style={{ zIndex: "var(--z-tooltip, 100)" }}
          className="z-[100] rounded-sm border border-line bg-overlay px-2 py-1 text-[11.5px] text-ink shadow-pop data-[state=delayed-open]:animate-[penai-fade-in_.12s_ease-out]"
        >
          {content}
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  );
  return hasRootProvider ? root : <RTooltip.Provider delayDuration={200}>{root}</RTooltip.Provider>;
}
