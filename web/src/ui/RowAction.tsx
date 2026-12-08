import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Tooltip } from "./Tooltip";
import { IconButton } from "./IconButton";
import { ConfirmButton } from "./ConfirmButton";
import type { ConfirmOptions } from "./ConfirmDialog";

export interface RowActionProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 同时作为可访问名称与 Tooltip 提示 */
  label: string;
  danger?: boolean;
  /** 提供后点击先弹确认,确认才执行 onConfirm;用于删除等破坏性操作 */
  confirm?: ConfirmOptions;
  onConfirm?: () => void;
  children: ReactNode;
}

// 行内操作按钮的统一形态:sm 图标钮 + Tooltip,编辑/删除等操作在全站共用这一种呈现。
export function RowAction({ label, danger, confirm, onConfirm, children, ...props }: RowActionProps) {
  const variant = danger ? ("danger-ghost" as const) : ("ghost" as const);
  const button =
    confirm && onConfirm ? (
      <ConfirmButton
        confirm={confirm}
        onConfirm={onConfirm}
        variant={variant}
        size="sm"
        aria-label={label}
        title={label}
        className="h-7 w-7 px-0"
        {...props}
      >
        {children}
      </ConfirmButton>
    ) : (
      <IconButton label={label} variant={variant} size="sm" {...props}>
        {children}
      </IconButton>
    );
  return <Tooltip content={label}>{button}</Tooltip>;
}
