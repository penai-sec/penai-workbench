import { RefreshCw, TriangleAlert } from "lucide-react";
import { apiErrorMessage } from "../api/errors";
import { cn } from "./cn";
import { Button } from "./Button";

// 数据加载失败的统一呈现:错误必须可见,且给出重试动作。
export function ErrorState({
  title = "加载失败",
  message,
  error,
  onRetry,
  className,
}: {
  title?: string;
  message?: React.ReactNode;
  error?: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  const displayMessage = message ?? (error !== undefined && error !== null ? apiErrorMessage(error, title) : undefined);
  return (
    <div className={cn("flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center", className)}>
      <TriangleAlert className="mb-1 size-6 text-danger" strokeWidth={1.5} />
      <p className="text-[13px] font-medium text-ink-2">{title}</p>
      {displayMessage && <p className="max-w-sm break-all text-xs leading-relaxed text-ink-3">{displayMessage}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-2.5" onClick={onRetry}>
          <RefreshCw />
          重试
        </Button>
      )}
    </div>
  );
}
