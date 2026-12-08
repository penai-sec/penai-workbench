import type { ReactNode } from "react";
import { cn } from "./cn";

// 对 JSON.stringify 的输出做轻量着色(键=强调色,字符串=绿,数字=琥珀,字面量=蓝)。
// 输入是自家生成的 JSON 文本,不是用户自由文本,正则着色是安全的。
const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

export function JsonView({ value, className }: { value: unknown; className?: string }) {
  const text = JSON.stringify(value, null, 2) ?? "null";
  const nodes: ReactNode[] = [];
  let last = 0;
  let index = 0;
  let match: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  while ((match = TOKEN.exec(text))) {
    if (match.index > last) {
      nodes.push(
        <span key={index++} className="text-ink-2">
          {text.slice(last, match.index)}
        </span>,
      );
    }
    if (match[1] !== undefined) {
      nodes.push(
        match[2] !== undefined ? (
          <span key={index++}>
            <span className="text-accent">{match[1]}</span>
            <span className="text-ink-3">{match[2]}</span>
          </span>
        ) : (
          <span key={index++} className="text-ok">
            {match[1]}
          </span>
        ),
      );
    } else if (match[3] !== undefined) {
      nodes.push(
        <span key={index++} className="text-accent-hover">
          {match[3]}
        </span>,
      );
    } else if (match[4] !== undefined) {
      nodes.push(
        <span key={index++} className="text-warn">
          {match[4]}
        </span>,
      );
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    nodes.push(
      <span key={index++} className="text-ink-2">
        {text.slice(last)}
      </span>,
    );
  }
  return <pre className={cn("overflow-auto rounded-sm border border-line bg-log p-3.5 font-mono text-xs leading-relaxed", className)}>{nodes}</pre>;
}
