import { X } from "lucide-react";
import { Input, type InputProps } from "./Input";
import { cn } from "./cn";

export interface DateTimeInputProps extends Omit<InputProps, "type" | "value" | "onChange"> {
  value: string;
  onValueChange: (value: string) => void;
  clearable?: boolean;
}

/** 带一键清空的本地日期时间输入控件（`datetime-local`）。 */
export function DateTimeInput({
  value,
  onValueChange,
  clearable = true,
  className,
  disabled,
  ...props
}: DateTimeInputProps) {
  return (
    <div className="relative flex items-center">
      <Input
        {...props}
        type="datetime-local"
        value={value}
        disabled={disabled}
        onChange={(e) => onValueChange(e.target.value)}
        className={cn(clearable && value && !disabled && "pr-8", className)}
      />
      {clearable && value && !disabled && (
        <button
          type="button"
          aria-label="清除时间"
          onClick={() => onValueChange("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-ink-3 transition-colors hover:bg-hover hover:text-ink"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
