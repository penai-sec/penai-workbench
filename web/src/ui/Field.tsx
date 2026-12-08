import type { ReactNode } from "react";
import { cn } from "./cn";

// 表单字段容器:统一 label / 错误 / 提示的排版,配合 react-hook-form 使用。
export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className,
}: {
  label?: ReactNode;
  htmlFor?: string;
  error?: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <span className="flex items-center gap-0.5 text-xs font-medium text-ink-2">
          <label htmlFor={htmlFor}>{label}</label>
          {required && <span className="text-danger">*</span>}
        </span>
      )}
      {children}
      {error ? (
        <p className="text-[11.5px] leading-snug text-danger">{error}</p>
      ) : hint ? (
        <p className="text-[11.5px] leading-snug text-ink-3">{hint}</p>
      ) : null}
    </div>
  );
}
