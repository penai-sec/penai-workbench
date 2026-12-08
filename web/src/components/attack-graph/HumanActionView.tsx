import { useState } from "react";
import { Code2, Terminal } from "lucide-react";

/* ================== 人类可读动作/Payload 呈现组件 ================== */
export function HumanActionView({
  action,
}: {
  action: Record<string, unknown> | undefined;
}) {
  const [showRaw, setShowRaw] = useState(false);

  if (!action || Object.keys(action).length === 0) {
    return <div className="text-ink-3 text-xs">未记录具体触发动作</div>;
  }

  // 提炼关键可读信息
  const method = String(action.method || "").toUpperCase();
  const rawTool = String(action.tool || action.kind || "").trim();
  const rawTarget = String(
    action.target || action.url || action.location || action.entrypoint || ""
  ).trim();
  const actionId = action.action_ledger_id || action.action_id;
  const url = String(action.url || "").trim();
  const httpStatus = action.http_status ? String(action.http_status) : null;

  // 友好化 tool 名称
  const tool =
    rawTool === "http_request"
      ? "HTTP 网络请求"
      : rawTool === "VERIFICATION_TRIGGER"
        ? "漏洞验证执行"
        : rawTool
          ? rawTool.replace(/_/g, " ")
          : "利用动作";

  // 友好化 target，过滤诸如 CONFIG_LEAK on 1 这种机械占位符
  let target = rawTarget;
  if (/^[A-Z_]+ on \d+$/.test(target)) {
    target = url ? url.split("?")[0] : "";
  }

  // 提取具体的命令/注入荷载（若有）
  const command = String(
    action.command || action.cmd || action.payload || action.payload_text || ""
  ).trim();

  // 提取有价值的参数（排除内部数据库 ID）
  const ignoredKeys = new Set([
    "action_ledger_id",
    "action_id",
    "asset_id",
    "evidence_action_ids",
    "exchange_index",
    "raw_kind",
    "kind",
    "tool",
    "method",
    "target",
    "url",
    "raw_url",
    "location",
    "command",
    "cmd",
    "payload",
    "payload_text",
    "http_status",
  ]);

  const customParams = Object.entries(action).filter(
    ([k, v]) => !ignoredKeys.has(k) && v !== null && v !== "" && v !== undefined
  );

  return (
    <div className="human-action-card min-w-0 max-w-full">
      {/* 动作头部：工具、方法、流水号 */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Terminal className="size-3.5 text-accent shrink-0" />
          <span className="font-semibold text-ink">{tool}</span>
          {method && (
            <span className="px-1.5 py-0.5 rounded text-[10.5px] font-mono font-semibold bg-accent-soft text-accent">
              {method}
            </span>
          )}
          {httpStatus && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-ok/15 text-ok border border-ok/30">
              {httpStatus}
            </span>
          )}
        </div>
        {actionId != null && actionId !== "" && (
          <span className="text-[11px] font-mono text-ink-3">
            Action #{String(actionId)}
          </span>
        )}
      </div>

      {/* 请求 URL（若有） */}
      {url && (
        <div className="mt-2 text-xs">
          <span className="text-ink-3 font-medium">请求 URL: </span>
          <span className="font-mono text-ink break-words break-all text-[11.5px] select-all">
            {url}
          </span>
        </div>
      )}

      {/* 攻击目标 / 目标地址 */}
      {!url && target && (
        <div className="mt-2 text-xs">
          <span className="text-ink-3 font-medium">攻击目标: </span>
          <span className="font-mono text-ink break-words break-all font-medium">
            {target}
          </span>
        </div>
      )}

      {/* 核心命令 / 利用 Payload */}
      {command && (
        <div className="mt-2.5 text-xs">
          <div className="text-ink-3 font-medium mb-1 flex items-center justify-between">
            <span>执行命令 / 注入 Payload:</span>
            <span className="text-[10px] text-ink-3 font-mono">Shell Command</span>
          </div>
          <div className="bg-canvas border border-line rounded-lg p-2.5 font-mono text-[11.5px] text-accent leading-relaxed break-words break-all select-all shadow-inner">
            <span className="text-ink-3 select-none mr-1.5">$</span>
            {command}
          </div>
        </div>
      )}

      {/* 自定义参数清单 */}
      {customParams.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-line/60 space-y-1 text-xs">
          <div className="text-ink-3 font-medium text-[11px]">调用参数:</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {customParams.map(([k, v]) => (
              <div
                key={k}
                className="bg-canvas/80 px-2 py-1 rounded border border-line text-[11px] min-w-0"
              >
                <span className="text-ink-3 font-mono">{k}: </span>
                <span className="text-ink font-mono break-words break-all">
                  {typeof v === "object" ? JSON.stringify(v) : String(v)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 折叠查看原始底层 JSON */}
      <div className="mt-2.5 pt-1.5 flex items-center justify-between">
        <button
          type="button"
          className="inline-flex items-center gap-1 text-[11px] text-ink-3 hover:text-accent transition-colors"
          onClick={() => setShowRaw(!showRaw)}
        >
          <Code2 className="size-3" />
          <span>{showRaw ? "收起底层数据" : "查看原始 JSON"}</span>
        </button>
      </div>

      {showRaw && (
        <pre className="mt-2 p-2.5 bg-canvas border border-line rounded text-[10.5px] font-mono text-ink-2 overflow-x-auto max-h-40 break-words break-all">
          {JSON.stringify(action, null, 2)}
        </pre>
      )}
    </div>
  );
}
