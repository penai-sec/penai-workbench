import { useContext, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Terminal,
} from "lucide-react";
import { toast } from "../ui";
import { EvidenceAccessContext } from "./EvidenceAccessContext";
import EvidenceAddress from "./EvidenceAddress";
import api from "../api/client";
import { apiFileErrorMessage } from "../api/errors";
import type {
  DiscoveryStep,
  HttpDiscoveryExchange,
  HttpRequestSnapshot,
  HttpResponseSnapshot,
} from "../api/types";
import { cn } from "../ui/cn";
import { copyToClipboard } from "../utils/clipboard";
import { addressLabel } from "../utils/evidencePresentation";
import ReceiptImageButton from "./ReceiptImageButton";

interface Props {
  showSourceActions?: boolean;
  steps?: DiscoveryStep[];
  receiptTaskId?: number;
  anchorPrefix?: string;
  primaryProof?: boolean;
  embedded?: boolean;
}

function copyText(text: string, label: string) {
  if (!text) return;
  void copyToClipboard(text, label);
}

function downloadText(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function formatBytes(value?: number | null) {
  if (value === undefined || value === null) return "未知大小";
  if (value < 1024) return `${value} B`;
  return `${(value / 1024).toFixed(1)} KiB`;
}

function statusBadge(statusCode?: number | null) {
  if (statusCode === undefined || statusCode === null) {
    return <span className="rounded-md border border-line bg-hover px-2 py-0.5 text-xs font-mono font-bold text-ink-3">—</span>;
  }
  let color = "bg-ok/15 text-ok border-ok/30";
  if (statusCode >= 500) color = "bg-danger/15 text-danger border-danger/30";
  else if (statusCode >= 400) color = "bg-warn/15 text-warn border-warn/30";
  else if (statusCode >= 300) color = "bg-blue-500/15 text-blue-400 border-blue-500/30";
  return (
    <span className={cn("rounded-md border px-2 py-0.5 text-xs font-mono font-bold tracking-tight", color)}>
      {statusCode}
    </span>
  );
}

function methodBadge(method?: string | null) {
  const m = (method || "方法未记录").toUpperCase();
  let color = "bg-ok/15 text-ok border-ok/30";
  if (m === "POST") color = "bg-accent/15 text-accent border-accent/30";
  else if (m === "PUT") color = "bg-warn/15 text-warn border-warn/30";
  else if (m === "DELETE") color = "bg-danger/15 text-danger border-danger/30";
  else if (m === "PATCH") color = "bg-purple-500/15 text-purple-400 border-purple-500/30";
  return (
    <span className={cn("rounded border px-2 py-0.5 text-xs font-mono font-bold shrink-0", color)}>
      {m}
    </span>
  );
}

const _SKIPPED_CURL_HEADERS = new Set([
  "content-length",
  "host",
  "proxy-connection",
  "proxy-authorization",
  "connection",
  "keep-alive",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export function buildCurlCommand(req: HttpRequestSnapshot): string {
  const rawMethod = (req.method || "GET").toUpperCase();
  const method = /^[A-Z-]+$/.test(rawMethod) ? rawMethod : "GET";
  const parts: string[] = [`curl -i -X ${method} ${shellQuote(req.url || "")}`];
  if (req.headers && typeof req.headers === "object") {
    for (const [k, v] of Object.entries(req.headers)) {
      if (_SKIPPED_CURL_HEADERS.has(k.toLowerCase())) continue;
      const safeHeaderName = String(k).replace(/[\r\n]/g, "");
      const safeHeaderValue = String(v).replace(/[\r\n]/g, "");
      parts.push(`  -H ${shellQuote(`${safeHeaderName}: ${safeHeaderValue}`)}`);
    }
  }
  if (req.body && req.body.trim()) {
    parts.push(`  --data ${shellQuote(req.body)}`);
  }
  return parts.join(" \\\n");
}

function extractQueryEntries(rawUrl: string): Array<[string, string]> {
  if (!rawUrl || !rawUrl.includes("?")) return [];
  try {
    const parsed = new URL(rawUrl, "http://placeholder.invalid");
    return Array.from(parsed.searchParams.entries());
  } catch {
    const query = rawUrl.split("?")[1]?.split("#")[0] || "";
    if (!query) return [];
    const params = new URLSearchParams(query);
    return Array.from(params.entries());
  }
}

function buildRawRequestText(req: HttpRequestSnapshot): string {
  if (req.protocol_text && req.protocol_text.trim()) {
    return req.protocol_text;
  }
  let target = "/";
  let hostHeader = "";
  if (req.url) {
    try {
      const parsed = new URL(req.url, "http://placeholder.invalid");
      target = `${parsed.pathname || "/"}${parsed.search || ""}`;
      if (parsed.host && parsed.host !== "placeholder.invalid") {
        hostHeader = parsed.host;
      }
    } catch {
      target = req.url;
    }
  }
  const lines = [`${(req.method || "GET").toUpperCase()} ${target} HTTP/1.1`];
  const entries = Object.entries(req.headers || {}).filter(
    ([name]) => !["proxy-connection", "proxy-authorization"].includes(name.toLowerCase()),
  );
  if (hostHeader && !entries.some(([name]) => name.toLowerCase() === "host")) {
    lines.push(`Host: ${hostHeader}`);
  }
  for (const [name, value] of entries) {
    lines.push(`${name}: ${value}`);
  }
  return `${lines.join("\r\n")}\r\n\r\n${req.body || ""}`;
}

function buildRawResponseText(res: HttpResponseSnapshot): string {
  if (res.protocol_text && res.protocol_text.trim()) {
    return res.protocol_text;
  }
  const status = res.status_code != null ? String(res.status_code) : "---";
  const lines = [`HTTP/1.1 ${status}`];
  for (const [name, value] of Object.entries(res.headers || {})) {
    lines.push(`${name}: ${value}`);
  }
  return `${lines.join("\r\n")}\r\n\r\n${res.body || ""}`;
}

function splitHttpHeadAndBody(raw: string): { head: string; body: string; hasSeparator: boolean } {
  const crlfIdx = raw.indexOf("\r\n\r\n");
  if (crlfIdx >= 0) {
    return { head: raw.slice(0, crlfIdx), body: raw.slice(crlfIdx + 4), hasSeparator: true };
  }
  const lfIdx = raw.indexOf("\n\n");
  if (lfIdx >= 0) {
    return { head: raw.slice(0, lfIdx), body: raw.slice(lfIdx + 2), hasSeparator: true };
  }
  return { head: raw, body: "", hasSeparator: false };
}

function tryPrettyJson(text: string): string | null {
  const trimmed = (text || "").trim();
  if (!trimmed || (!trimmed.startsWith("{") && !trimmed.startsWith("["))) {
    return null;
  }
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    return null;
  }
}

function formatProtocolForDisplay(raw: string, prettyJson: boolean): { head: string; body: string; hasSeparator: boolean } {
  const parts = splitHttpHeadAndBody(raw);
  if (prettyJson && parts.body) {
    const formatted = tryPrettyJson(parts.body);
    if (formatted !== null) {
      return { ...parts, body: formatted };
    }
  }
  return parts;
}

function stepRoleBadge(role?: string) {
  if (role === "PRIMARY_PROOF") {
    return (
      <span className="rounded border border-accent/40 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
        关键证明回执
      </span>
    );
  }
  if (role === "BASELINE") {
    return (
      <span className="rounded border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-2">
        正常输入基线
      </span>
    );
  }
  if (role === "REFERENCE") {
    return (
      <span className="rounded border border-line bg-canvas px-2 py-0.5 text-[11px] text-ink-3">
        公开参考查询
      </span>
    );
  }
  return null;
}

function HttpProtocolPre({
  raw,
  wrap,
  prettyJson,
  emptyBodyHint,
}: {
  raw: string;
  wrap: boolean;
  prettyJson: boolean;
  emptyBodyHint?: string;
}) {
  const { head, body, hasSeparator } = useMemo(
    () => formatProtocolForDisplay(raw, prettyJson),
    [raw, prettyJson],
  );
  const headLines = useMemo(() => head.split(/\r?\n/), [head]);
  const whitespaceCls = wrap ? "whitespace-pre-wrap break-all" : "whitespace-pre";

  return (
    <pre
      className={cn(
        "m-0 max-h-[440px] overflow-auto bg-log p-3 font-mono text-[12px] leading-relaxed select-text text-ink-2",
        whitespaceCls,
      )}
    >
      {headLines.map((line, idx) => {
        if (idx === 0) {
          return (
            <div key={idx} className="font-semibold text-accent">
              {line}
            </div>
          );
        }
        const colonIdx = line.indexOf(":");
        if (colonIdx > 0) {
          const headerName = line.slice(0, colonIdx);
          const headerValue = line.slice(colonIdx + 1);
          return (
            <div key={idx}>
              <span className="font-semibold text-ink-3">{headerName}:</span>
              <span className="text-ink-2">{headerValue}</span>
            </div>
          );
        }
        return <div key={idx}>{line}</div>;
      })}
      {(hasSeparator || body) && <div className="h-3" aria-hidden="true" />}
      {body ? (
        <div className="text-ink">{body}</div>
      ) : emptyBodyHint ? (
        <div className="italic text-ink-3">{emptyBodyHint}</div>
      ) : null}
    </pre>
  );
}

function CodeInspector({
  content,
  maxHeight = "400px",
  wrap = false,
  label = "内容",
}: {
  content: string;
  maxHeight?: string;
  wrap?: boolean;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [isWrapped, setIsWrapped] = useState(wrap);
  const lines = useMemo(() => (content || "").split("\n"), [content]);

  return (
    <div className="relative rounded-lg border border-line bg-log text-xs font-mono">
      <div className="flex items-center justify-between border-b border-line bg-canvas/60 px-3 py-1.5 text-[11px] text-ink-3">
        <span>{lines.length} 行 · {formatBytes(content.length)}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsWrapped(!isWrapped)}
            className="cursor-pointer text-ink-3 hover:text-ink transition-colors"
          >
            {isWrapped ? "单行溢出" : "自动换行"}
          </button>
          <button
            type="button"
            onClick={() => {
              copyText(content, label);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="inline-flex cursor-pointer items-center gap-1 text-ink-3 hover:text-ink transition-colors"
          >
            {copied ? <Check className="size-3 text-ok" /> : <Copy className="size-3" />}
            {copied ? "已复制" : "复制"}
          </button>
        </div>
      </div>
      <div
        style={{ maxHeight }}
        className={cn(
          "overflow-auto p-3 text-ink-2 leading-relaxed select-text",
          isWrapped ? "whitespace-pre-wrap break-all" : "whitespace-pre",
        )}
      >
        {content || "(无内容)"}
      </div>
    </div>
  );
}

function HttpExchangeCard({
  exchange,
  totalHops,
}: {
  exchange: HttpDiscoveryExchange;
  totalHops: number;
}) {
  const [wrap, setWrap] = useState(true);
  const [prettyJson, setPrettyJson] = useState(true);
  const [copiedSide, setCopiedSide] = useState<"" | "req" | "res">("");
  const req = exchange.request;
  const res = exchange.response;
  const duration = exchange.elapsed_ms ?? exchange.duration_ms;
  const url = req.url || "";
  const compactUrl = url ? addressLabel(url) : "未记录 URL";
  const queryEntries = useMemo(() => extractQueryEntries(url), [url]);
  const curlCmd = useMemo(() => buildCurlCommand(req), [req]);
  const rawRequestText = useMemo(() => buildRawRequestText(req), [req]);
  const rawResponseText = useMemo(() => buildRawResponseText(res), [res]);
  const hasJsonPayload = useMemo(() => {
    const reqParts = splitHttpHeadAndBody(rawRequestText);
    const resParts = splitHttpHeadAndBody(rawResponseText);
    return Boolean(tryPrettyJson(reqParts.body) || tryPrettyJson(resParts.body));
  }, [rawRequestText, rawResponseText]);

  const handleCopySide = (side: "req" | "res", text: string, label: string) => {
    copyText(text, label);
    setCopiedSide(side);
    setTimeout(() => setCopiedSide(""), 1500);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      {/* Burp Suite Repeater 顶部单行控制条 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line bg-canvas/70 px-3.5 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {totalHops > 1 && (
            <span className="rounded bg-hover px-1.5 py-0.5 text-[10px] font-mono text-ink-3 border border-line shrink-0">
              Hop {exchange.hop_index}
            </span>
          )}
          {methodBadge(req.method)}
          <span className="truncate font-mono text-xs font-semibold text-ink select-all" title={compactUrl}>
            {compactUrl}
          </span>
          {statusBadge(res.status_code)}
          {duration != null && (
            <span className="hidden sm:inline font-mono text-[11px] text-ink-3 shrink-0">
              {duration} ms
            </span>
          )}
          <span className="hidden md:inline font-mono text-[11px] text-ink-3 shrink-0">
            · {formatBytes(res.snapshot_size || res.body?.length)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setWrap((prev) => !prev)}
            className="cursor-pointer rounded-md border border-line bg-surface px-2 py-1 text-[11px] text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          >
            {wrap ? "单行溢出" : "自动换行"}
          </button>
          {hasJsonPayload && (
            <button
              type="button"
              onClick={() => setPrettyJson((prev) => !prev)}
              className="cursor-pointer rounded-md border border-line bg-surface px-2 py-1 text-[11px] text-ink-2 transition-colors hover:bg-hover hover:text-ink"
            >
              {prettyJson ? "JSON 原始文本" : "格式化 JSON"}
            </button>
          )}
          <button
            type="button"
            onClick={() => copyText(curlCmd, "cURL 复现命令")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-hover hover:border-accent"
            title="生成并复制完整 cURL 复现命令"
          >
            <Terminal className="size-3.5 text-accent" />
            复制 cURL
          </button>
          <button
            type="button"
            onClick={() => downloadText(
              `=== REQUEST ===\n${rawRequestText}\n\n=== RESPONSE ===\n${rawResponseText}`,
              `exchange-hop-${exchange.hop_index}.http`
            )}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line bg-surface px-2.5 py-1 text-xs text-ink-2 transition-colors hover:bg-hover"
            title="下载原始 HTTP 会话报文"
          >
            <Download className="size-3.5" />
            下载报文
          </button>
        </div>
      </div>

      {url && (
        <div className="border-b border-line bg-canvas/35 px-3.5 py-1.5">
          <EvidenceAddress value={url} />
        </div>
      )}

      {/* 查询参数快捷标注条 */}
      {queryEntries.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-canvas/35 px-3.5 py-2 text-xs">
          <span className="text-[11px] font-medium text-ink-3 shrink-0">查询参数</span>
          {queryEntries.map(([paramName, paramValue], qIdx) => (
            <span
              key={`${paramName}-${qIdx}`}
              className="inline-flex max-w-full items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-[11px]"
              title={`${paramName}=${paramValue}`}
            >
              <span className="font-semibold text-ink-2">{paramName}</span>
              <span className="text-ink-3">=</span>
              <span className="truncate max-w-96 text-accent select-all">
                {paramValue || "(空)"}
              </span>
            </span>
          ))}
        </div>
      )}

      {/* Burp Suite Repeater 左右并排原始请求与响应报文 */}
      <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* 左栏：原始请求报文 */}
        <section className="flex min-w-0 flex-col bg-log" aria-label="原始请求报文">
          <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas/60 px-3 py-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-ink">原始请求报文</span>
              <span className="font-mono text-ink-3">Request · {formatBytes(rawRequestText.length)}</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopySide("req", rawRequestText, "原始请求报文")}
              className="inline-flex cursor-pointer items-center gap-1 text-ink-3 hover:text-ink transition-colors"
            >
              {copiedSide === "req" ? <Check className="size-3 text-ok" /> : <Copy className="size-3" />}
              {copiedSide === "req" ? "已复制" : "复制请求"}
            </button>
          </div>
          <HttpProtocolPre raw={rawRequestText} wrap={wrap} prettyJson={prettyJson} />
        </section>

        {/* 右栏：原始响应报文 */}
        <section className="flex min-w-0 flex-col bg-log" aria-label="原始响应报文">
          <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas/60 px-3 py-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-ink">原始响应报文</span>
              <span className="font-mono text-ink-3">
                Response · {formatBytes(res.snapshot_size || rawResponseText.length)}
              </span>
              {res.truncated && (
                <span className="text-warn">已截断（点击右上角下载完整报文）</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleCopySide("res", rawResponseText, "原始响应报文")}
              className="inline-flex cursor-pointer items-center gap-1 text-ink-3 hover:text-ink transition-colors"
            >
              {copiedSide === "res" ? <Check className="size-3 text-ok" /> : <Copy className="size-3" />}
              {copiedSide === "res" ? "已复制" : "复制响应"}
            </button>
          </div>
          <HttpProtocolPre
            raw={rawResponseText}
            wrap={wrap}
            prettyJson={prettyJson}
            emptyBodyHint="// 服务端返回空响应体"
          />
        </section>
      </div>
    </div>
  );
}

export function HttpEvidence({ exchanges }: { exchanges: HttpDiscoveryExchange[] }) {
  if (!exchanges.length) {
    return <div className="py-8 text-center text-xs text-ink-3">该动作未产生保存的 HTTP 交互记录</div>;
  }
  return (
    <div className="flex flex-col gap-4">
      {exchanges.map((exchange, index) => (
        <HttpExchangeCard
          key={`${exchange.hop_index}-${index}`}
          exchange={exchange}
          totalHops={exchanges.length}
        />
      ))}
    </div>
  );
}

function TerminalExecutionCard({ step, receiptTaskId }: { step: DiscoveryStep; receiptTaskId?: number }) {
  const imageTaskId = receiptTaskId ? step.source_task_id ?? receiptTaskId : undefined;
  const cmd = step.command || (typeof step.invocation === "string" ? step.invocation : JSON.stringify(step.invocation ?? {}, null, 2));
  const output = step.output || "";
  const exitCode = step.exit_code;

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      {/* 终端卡片标头 */}
      <div className="flex items-center justify-between border-b border-line bg-canvas/70 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Terminal className="size-4 text-ink-3" />
          <span className="font-mono text-xs font-semibold text-ink">执行回执</span>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {imageTaskId && step.action_id > 0 && output && <ReceiptImageButton taskId={imageTaskId} actionId={step.action_id} />}
          {exitCode !== undefined && exitCode !== null && (
            <span
              className={cn(
                "rounded px-2 py-0.5 font-mono text-[11px] font-bold",
                exitCode === 0 ? "bg-ok/15 text-ok" : "bg-danger/15 text-danger",
              )}
            >
              Exit Code: {exitCode}
            </span>
          )}
          <button
            type="button"
            onClick={() => copyText(cmd, step.command ? "执行命令" : "调用参数")}
            className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-0.5 text-xs text-ink-2 hover:text-ink hover:bg-hover"
          >
            <Copy className="size-3" />{step.command ? "复制命令" : "复制参数"}
          </button>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-3">
        {/* 命令栏 */}
        <div className="rounded-lg border border-line bg-log p-3 font-mono text-xs text-accent">
          <div className="text-[10px] text-ink-3 mb-1">{step.command ? "执行命令" : "调用参数"}</div>
          <div className="select-all whitespace-pre-wrap break-all">{cmd}</div>
        </div>

        {/* 脚本内容 */}
        {step.script && (
          <div className="rounded-lg border border-line bg-canvas/60 p-3">
            <div className="flex items-center justify-between text-xs font-semibold text-ink mb-1.5">
              <span>执行脚本 · {step.script.runtime}</span>
              {step.script.sha256 && (
                <span className="font-mono text-[10px] text-ink-3">SHA-256: {step.script.sha256.slice(0, 16)}…</span>
              )}
            </div>
            <CodeInspector content={step.script.content} label="脚本内容" maxHeight="200px" />
          </div>
        )}

        {/* 输出结果 */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-ink">
            <span>记录输出</span>
            <button
              type="button"
              onClick={() => copyText(output, "终端输出")}
              className="text-xs text-ink-3 hover:text-ink"
            >
              复制完整输出
            </button>
          </div>
          <CodeInspector content={output || "暂无归档输出"} label="执行输出" maxHeight="320px" wrap />
        </div>
      </div>
    </div>
  );
}

function displayStepTitle(step: DiscoveryStep) {
  if (step.presentation?.title) return step.presentation.title;
  if (step.kind === "HTTP") {
    const exchange = step.http_exchanges?.[0];
    if (exchange?.request?.url) {
      return `${(exchange.request.method || "HTTP").toUpperCase()} ${addressLabel(exchange.request.url)}`;
    }
    return exchange ? `${exchange.request.method || "HTTP"} 请求` : "HTTP 请求记录";
  }
  if (step.kind === "COMMAND" || step.kind === "SCRIPT") {
    return step.kind === "SCRIPT" ? "脚本执行" : "命令执行";
  }
  if (step.kind === "FILE") return "文件读取与归档";
  return `${step.tool || "动作"} 执行`;
}

export function DiscoveryStepItem({
  step,
  stepNumber,
  showSourceActions = true,
  receiptTaskId,
  anchorPrefix = "evidence-action",
  compactHeader = false,
  onDownloadOutput,
}: {
  step: DiscoveryStep;
  stepNumber: number;
  showSourceActions?: boolean;
  receiptTaskId?: number;
  anchorPrefix?: string;
  compactHeader?: boolean;
  onDownloadOutput?: (id: number) => void;
}) {
  const access = useContext(EvidenceAccessContext);
  const stepTitle = displayStepTitle(step);
  const summaryText = step.presentation?.summary?.trim();
  const conciseNote = summaryText && summaryText !== stepTitle ? summaryText : "";

  return (
    <article
      id={`${anchorPrefix}-${step.action_id}`}
      tabIndex={-1}
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-line bg-surface shadow-card focus:outline-2 focus:outline-accent",
        compactHeader ? "p-3" : "p-4",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {!compactHeader && (
            <div className="flex size-6 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-white shadow-sm shrink-0">
              {stepNumber}
            </div>
          )}
          <div className="min-w-0">
            <h4 className="line-clamp-2 break-all text-sm font-bold text-ink leading-snug">
              {stepTitle}
            </h4>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {stepRoleBadge(step.action_role)}
          {showSourceActions && (
            <span className="rounded bg-canvas px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-2 border border-line">
              Action #{step.action_id}
            </span>
          )}
          {step.action_status === "FAILED" && (
            <span className="rounded bg-danger/10 px-2 py-0.5 text-[11px] font-medium text-danger">
              执行失败
            </span>
          )}
          {step.tool && (
            <span className="rounded bg-hover px-2 py-0.5 font-mono text-[11px] text-ink-3">
              {step.tool}
            </span>
          )}
          {step.output_artifact_id && access && onDownloadOutput && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onDownloadOutput(step.output_artifact_id!);
              }}
              className="inline-flex items-center gap-1 text-accent hover:underline ml-1"
            >
              <Download className="size-3.5" /> 完整输出
            </button>
          )}
        </div>
      </div>

      {!compactHeader && conciseNote && (
        <p className="text-sm leading-relaxed text-ink-2">{conciseNote}</p>
      )}

      {step.http_exchanges?.length ? (
        <HttpEvidence exchanges={step.http_exchanges || []} />
      ) : null}
      {step.kind === "FILE" && (
        <details className="reading-disclosure">
          <summary>归档文件内容</summary>
          {step.artifact_path && (
            <p className="case-source">
              {step.artifact_path}
              {step.sha256 ? ` · SHA-256 ${step.sha256}` : ""}
            </p>
          )}
          <CodeInspector content={step.output || ""} label="归档内容" />
        </details>
      )}
      {step.kind !== "HTTP" &&
        step.kind !== "FILE" &&
        (step.http_exchanges?.length ? (
          <details className="reading-disclosure">
            <summary>命令与终端输出</summary>
            <TerminalExecutionCard step={step} receiptTaskId={receiptTaskId} />
          </details>
        ) : (
          <TerminalExecutionCard step={step} receiptTaskId={receiptTaskId} />
        ))}
    </article>
  );
}

export default function DiscoveryProcessViewer({
  steps,
  showSourceActions = true,
  receiptTaskId,
  anchorPrefix = "evidence-action",
  embedded = false,
}: Props) {
  const access = useContext(EvidenceAccessContext);
  const ordered = useMemo(() => [...(steps || [])].sort((a, b) => a.index - b.index), [steps]);

  const downloadOutput = async (id: number) => {
    try {
      const { data } = await api.get(access!.outputUrl(id), { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `evidence-${id}.log`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      toast.error(await apiFileErrorMessage(cause, "完整输出文件不可用，请检查归档状态或权限"));
    }
  };

  if (!ordered.length) {
    return (
      <div className="rounded-xl border border-line bg-surface p-10 text-center text-sm text-ink-3">
        当前漏洞暂无动作数据包记录。
      </div>
    );
  }

  return (
    <div className={embedded ? "flex flex-col gap-4" : "flex flex-col gap-6"}>
      {!embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4 shadow-card">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-ink">复现记录与数据包</h3>
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                {ordered.length} 步
              </span>
            </div>
            <p className="mt-1 text-xs text-ink-3">
              按执行顺序并排展示原始请求报文、原始响应报文与终端执行回执。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {ordered.map((step, idx) => (
              <a
                key={`${step.action_id}-${step.index}`}
                href={`#${anchorPrefix}-${step.action_id}`}
                className="inline-flex items-center gap-1 rounded-md border border-line bg-canvas px-2 py-1 text-[11px] font-mono text-ink-2 hover:border-accent hover:text-accent transition-colors"
                title={displayStepTitle(step)}
              >
                <span className="font-bold text-ink-3">{String(idx + 1).padStart(2, "0")}</span>
                <span className="truncate max-w-28">{step.tool || step.kind}</span>
              </a>
            ))}
          </div>
        </div>
      ) : (
        ordered.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {ordered.map((step, idx) => (
              <a
                key={`${step.action_id}-${step.index}`}
                href={`#${anchorPrefix}-${step.action_id}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 py-1 text-[11px] font-mono text-ink-2 hover:border-accent hover:text-accent transition-colors"
                title={displayStepTitle(step)}
              >
                <span className="font-bold text-ink-3">{String(idx + 1).padStart(2, "0")}</span>
                <span className="truncate max-w-44">{displayStepTitle(step)}</span>
              </a>
            ))}
          </div>
        )
      )}

      <div className="flex flex-col gap-4">
        {ordered.map((step, index) => (
          <DiscoveryStepItem
            key={`${step.action_id}-${step.index}`}
            step={step}
            stepNumber={index + 1}
            showSourceActions={showSourceActions}
            receiptTaskId={receiptTaskId}
            anchorPrefix={anchorPrefix}
            onDownloadOutput={access ? (id) => void downloadOutput(id) : undefined}
          />
        ))}
      </div>
    </div>
  );
}
