import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";

const fieldBase =
  "w-full rounded-sm border border-line-strong bg-elevated text-[13px] text-ink outline-none transition placeholder:text-ink-3 focus:ring-3 disabled:cursor-not-allowed disabled:opacity-45";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        fieldBase,
        "h-8.5 px-2.5",
        invalid ? "border-danger focus:border-danger focus:ring-danger/15" : "focus:border-accent focus:ring-accent-soft",
        className,
      )}
      {...props}
    />
  );
});

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean };

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      className={cn(
        fieldBase,
        "min-h-16 py-2 leading-relaxed",
        invalid ? "border-danger focus:border-danger focus:ring-danger/15" : "focus:border-accent focus:ring-accent-soft",
        className,
      )}
      {...props}
    />
  );
});
