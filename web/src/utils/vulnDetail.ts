// 漏洞中心与任务详情「漏洞 Tab」共用的详情渲染纯函数。
// 纯函数（无 JSX），供统一漏洞工作台与漏洞列表复用。
// 注意：发现过程数据包由详情端点按需返回
// （VulnerabilityDetail.discovery_steps），不再从 metadata 快照回退。

export function requestUrl(value: unknown): string {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    return typeof obj.url === "string" ? obj.url : typeof obj.path === "string" ? obj.path : "";
  }
  return typeof value === "string" ? value : "";
}

export function fullLocation(detail: { metadata?: Record<string, unknown> | null; location?: string | null }): string {
  const meta = detail.metadata || {};
  return (
    detail.location ||
    requestUrl(meta.entrypoint) ||
    ""
  );
}

export function decodeUnicode(text: string): string {
  if (!text) return "";
  try {
    return text.replace(/\\u([0-9a-fA-F]{4})/g, (_, code) =>
      String.fromCharCode(parseInt(code, 16))
    );
  } catch {
    return text;
  }
}

export function normalizeMarkdown(text: string): string {
  if (!text) return "";
  let content = decodeUnicode(text);
  // 处理标题与正文粘连：例如 "## 漏洞来源：说明..." 或 "## 漏洞产生点 Guns admin..."
  content = content.replace(
    /^(#{1,6}\s*(?:漏洞来源|漏洞产生点|漏洞发现过程|漏洞详细描述|复现步骤|利用方式|漏洞危害|漏洞分析|修复建议))[:：\s]+(.+)$/gm,
    "$1\n\n$2"
  );
  // 处理通用超长标题（一行超过 50 字符且带标点），拆分成标题与段落，防止整段大号高亮
  content = content.replace(
    /^(#{1,6}\s+[^\n:：]{2,20})[:：\s]+([^\n]{25,})$/gm,
    "$1\n\n$2"
  );
  return content;
}

export function cleanSummaryText(text?: string | null): string {
  if (!text) return "";
  let clean = decodeUnicode(text);
  // 剥离 Markdown 标题标记，如 ## 漏洞来源、### 漏洞产生点
  clean = clean.replace(/^#{1,6}\s*(?:漏洞来源|漏洞产生点|漏洞发现过程|漏洞详细描述|漏洞详情|背景|描述|复现步骤|利用方式|危害)?[:：\s]*/gm, "");
  clean = clean.replace(/^#{1,6}\s+/gm, "");
  // 压缩多余空白
  clean = clean.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
  return clean;
}

export function metadataTitle(detail: {
  metadata?: Record<string, unknown> | null;
  title?: string | null;
}): string {
  const value = detail.metadata?.title;
  const raw = typeof value === "string" && value.trim() ? value.trim() : (detail.title || "");
  return decodeUnicode(raw);
}
