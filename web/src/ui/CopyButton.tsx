import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyToClipboard } from "../utils/clipboard";
import { Button, type ButtonProps } from "./Button";
import { cn } from "./cn";

export interface CopyButtonProps extends Omit<ButtonProps, "onClick"> {
  text: string;
  label?: string;
  feedbackLabel?: string;
  showText?: boolean;
}

/**
 * 统一剪贴板复制按钮，内置 HTTP/权限降级与复制成功态视觉反馈。
 */
export function CopyButton({
  text,
  label = "内容",
  feedbackLabel,
  showText = false,
  className,
  size = "sm",
  variant = "ghost",
  ...props
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number>();

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyToClipboard(text, feedbackLabel ?? label);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      aria-label={props["aria-label"] ?? `复制${label}`}
      className={cn("gap-1.5", className)}
      onClick={() => void handleCopy()}
      {...props}
    >
      {copied ? <Check className="size-3.5 text-ok" /> : <Copy className="size-3.5" />}
      {showText && <span>{copied ? "已复制" : `复制${label}`}</span>}
    </Button>
  );
}
