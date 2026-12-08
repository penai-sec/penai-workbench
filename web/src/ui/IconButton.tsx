import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "./cn";
import { buttonVariants, type ButtonProps } from "./Button";

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 无文字按钮必须提供可访问名称 */
  label: string;
  variant?: ButtonProps["variant"];
  /** sm 对应表格行内操作(h-7),md 为默认(h-8) */
  size?: ButtonProps["size"];
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, variant = "ghost", size, className, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(buttonVariants({ variant, size }), "h-8 w-8 px-0", size === "sm" && "h-7 w-7", className)}
      {...props}
    >
      {children}
    </button>
  );
});
