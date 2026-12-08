import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "./cn";

const SAFE_SCHEMES = new Set(["http:", "https:", "mailto:"]);

export function safeMarkdownUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") || trimmed.startsWith("#") || trimmed.startsWith("./") || trimmed.startsWith("../")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return SAFE_SCHEMES.has(parsed.protocol) ? trimmed : "";
  } catch {
    return "";
  }
}

export interface SafeMarkdownProps {
  children?: string | null;
  className?: string;
  components?: Components;
}

/**
 * 安全 Markdown 渲染组件：开启 GFM，过滤危险 URI Scheme（javascript:/data: 等），并对外部链接附加安全属性。
 */
export function SafeMarkdown({ children, className, components }: SafeMarkdownProps) {
  if (!children) return null;
  const { a: CustomAnchor, table: CustomTable, ...restComponents } = components ?? {};
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      urlTransform={safeMarkdownUrl}
      className={cn("cp-markdown break-words", className)}
      components={{
        ...restComponents,
        a: CustomAnchor
          ? CustomAnchor
          : ({ node, ...props }) => {
              const href = props.href ?? "";
              const isExternal = href.startsWith("http://") || href.startsWith("https://");
              return (
                <a
                  {...props}
                  target={isExternal ? "_blank" : undefined}
                  rel={isExternal ? "noopener noreferrer" : undefined}
                />
              );
            },
        table: CustomTable
          ? CustomTable
          : ({ node, ...props }) => (
              <div className="cp-table-wrap overflow-x-auto">
                <table {...props} />
              </div>
            ),
      }}
    >
      {children}
    </ReactMarkdown>
  );
}
