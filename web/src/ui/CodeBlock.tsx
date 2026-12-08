import { cn } from "./cn";

export function CodeBlock({ code, className, wrap }: { code: string; className?: string; wrap?: boolean }) {
  return (
    <pre
      className={cn(
        "overflow-x-auto rounded-sm border border-line bg-log p-3 font-mono text-xs leading-relaxed text-ink-2",
        wrap && "whitespace-pre-wrap break-all",
        className,
      )}
    >
      <code>{code}</code>
    </pre>
  );
}
