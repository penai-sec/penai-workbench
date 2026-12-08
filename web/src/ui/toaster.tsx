import { Toaster, toast as sonnerToast } from "sonner";
import { useTheme } from "./theme";

// 全站唯一 Toast 入口:import { toast } from "@/ui"
export const toast = sonnerToast;

export function PenaiToaster() {
  const { effective } = useTheme();
  return (
    <>
      <Toaster
        theme={effective}
        position="top-center"
        offset={16}
        style={{ zIndex: "var(--z-toast, 110)" }}
        toastOptions={{
          style: {
            background: "var(--bg-overlay)",
            border: "1px solid var(--border-strong)",
            color: "var(--text-1)",
            borderRadius: "10px",
            boxShadow: "var(--shadow-2)",
            fontSize: "13px",
          },
        }}
      />
      <Toaster
        id="notifications"
        theme={effective}
        position="top-right"
        offset={{ top: 16, right: 16 }}
        gap={10}
        visibleToasts={3}
        style={{ zIndex: "var(--z-toast, 110)" }}
        toastOptions={{ unstyled: true }}
      />
    </>
  );
}
