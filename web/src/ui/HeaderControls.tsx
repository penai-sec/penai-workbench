import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const ControlsContext = createContext<{
  target: HTMLDivElement | null;
  setTarget: (target: HTMLDivElement | null) => void;
} | null>(null);

/** Let nested tabs place their own controls in the shared page header. */
export function HeaderControlsProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const value = useMemo(() => ({ target, setTarget }), [target]);
  return <ControlsContext.Provider value={value}>{children}</ControlsContext.Provider>;
}

export function HeaderControlsSlot() {
  const context = useContext(ControlsContext);
  return <div ref={context?.setTarget} className="flex min-w-0 max-w-full flex-wrap items-center gap-2" />;
}

export function HeaderControls({ children }: { children: ReactNode }) {
  const context = useContext(ControlsContext);
  if (!context) return <>{children}</>;
  return context.target ? createPortal(children, context.target) : null;
}
