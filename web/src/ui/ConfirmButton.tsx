import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Button, type ButtonProps } from "./Button";
import { useOptionalConfirm, type ConfirmOptions } from "./ConfirmDialog";

export interface ConfirmButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  confirm: ConfirmOptions;
  onConfirm: () => void;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}

// 点击先弹确认,确认后才触发 onConfirm;用于删除、吊销等破坏性操作。
export const ConfirmButton = forwardRef<HTMLButtonElement, ConfirmButtonProps>(function ConfirmButton(
  { confirm, onConfirm, variant = "danger", size = "sm", onClick, ...props },
  ref,
) {
  const confirmAction = useOptionalConfirm();
  return (
    <Button
      ref={ref}
      variant={variant}
      size={size}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        if (!confirmAction) {
          onConfirm();
          return;
        }
        void confirmAction(confirm).then((ok) => {
          if (ok) onConfirm();
        });
      }}
      {...props}
    />
  );
});
