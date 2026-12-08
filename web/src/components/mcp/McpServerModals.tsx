import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Plus, Trash2, XCircle } from "lucide-react";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import type { McpServer } from "../../api/types";
import { Button, Field, IconButton, Input, Modal, Select, Textarea, toast } from "../../ui";
import { cn } from "../../ui/cn";

export const TRUST_LEVELS = ["EXPERIMENTAL", "TRUSTED", "RESTRICTED"];

interface KeyValueEntry {
  key: string;
  value: string;
}

interface ParsedMcpServerPayload {
  name: string;
  slug: string;
  transport: "STDIO" | "STREAMABLE_HTTP";
  trust_level: string;
  managed_mode: "PLATFORM";
  config: Record<string, unknown>;
  hasPlainEnv?: boolean;
}

interface ServerManualState {
  name: string;
  slug: string;
  transport: "STDIO" | "STREAMABLE_HTTP";
  trust_level: string;
  timeout_seconds: number;
  url: string;
  command: string;
  cwd: string;
  argsList: string[];
  secretRefs: KeyValueEntry[];
}

function recordToEntries(obj: unknown): KeyValueEntry[] {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return [];
  return Object.entries(obj as Record<string, unknown>).map(([key, value]) => ({
    key,
    value: String(value ?? ""),
  }));
}

function entriesToRecord(entries: KeyValueEntry[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const item of entries) {
    const k = item.key.trim();
    const v = item.value.trim();
    if (k && v) result[k] = v;
  }
  return result;
}

function buildConfigFromState(state: ServerManualState): Record<string, unknown> {
  const secretRefs = entriesToRecord(state.secretRefs);
  const timeoutSeconds = Number.isFinite(state.timeout_seconds) && state.timeout_seconds > 0 ? state.timeout_seconds : 120;
  if (state.transport === "STREAMABLE_HTTP") {
    if (!state.url.trim()) throw new Error("请填写 Endpoint URL");
    return {
      timeout_seconds: timeoutSeconds,
      url: state.url.trim(),
      header_env_refs: secretRefs,
    };
  }
  if (!state.command.trim()) throw new Error("请填写可执行文件");
  return {
    timeout_seconds: timeoutSeconds,
    command: state.command.trim(),
    args: state.argsList.map((item) => item.trim()).filter(Boolean),
    ...(state.cwd.trim() ? { cwd: state.cwd.trim() } : {}),
    env_refs: secretRefs,
  };
}

function stateFromServer(server: McpServer): ServerManualState {
  const cfg = (server.config ?? {}) as Record<string, unknown>;
  const transport = server.transport === "STREAMABLE_HTTP" ? "STREAMABLE_HTTP" : "STDIO";
  return {
    name: server.name,
    slug: server.slug,
    transport,
    trust_level: server.trust_level || "EXPERIMENTAL",
    timeout_seconds: typeof cfg.timeout_seconds === "number" ? cfg.timeout_seconds : 120,
    url: typeof cfg.url === "string" ? cfg.url : "",
    command: typeof cfg.command === "string" ? cfg.command : "",
    cwd: typeof cfg.cwd === "string" ? cfg.cwd : "",
    argsList: Array.isArray(cfg.args) ? cfg.args.map((a) => String(a)) : [],
    secretRefs: recordToEntries(transport === "STREAMABLE_HTTP" ? cfg.header_env_refs : cfg.env_refs),
  };
}

function parseJsonMcp(jsonStr: string): ParsedMcpServerPayload[] {
  const parsed: unknown = JSON.parse(jsonStr);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("无效的 JSON 格式，必须是对象");
  }
  const root = parsed as Record<string, unknown>;
  let serversMap: Record<string, unknown>;

  if (root.mcpServers && typeof root.mcpServers === "object" && !Array.isArray(root.mcpServers)) {
    serversMap = root.mcpServers as Record<string, unknown>;
  } else if ("command" in root || "url" in root) {
    serversMap = { "imported-server": root };
  } else {
    serversMap = root;
  }

  const result: ParsedMcpServerPayload[] = [];
  for (const [key, rawVal] of Object.entries(serversMap)) {
    if (!rawVal || typeof rawVal !== "object" || Array.isArray(rawVal)) continue;
    const val = rawVal as Record<string, unknown>;
    let slug = key.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    if (!/^[a-z]/.test(slug)) slug = `mcp-${slug}`;

    const name = typeof val.name === "string" && val.name.trim() ? val.name : key;
    const transport: "STDIO" | "STREAMABLE_HTTP" = val.url ? "STREAMABLE_HTTP" : "STDIO";
    const timeoutSeconds = typeof val.timeout_seconds === "number" ? val.timeout_seconds : 120;

    if (transport === "STREAMABLE_HTTP") {
      result.push({
        name,
        slug,
        transport,
        trust_level: typeof val.trust_level === "string" ? val.trust_level : "EXPERIMENTAL",
        managed_mode: "PLATFORM",
        config: {
          timeout_seconds: timeoutSeconds,
          url: val.url,
          header_env_refs: val.header_env_refs || val.secret_refs || {},
        },
      });
    } else {
      let envRefs: Record<string, unknown> =
        (val.env_refs as Record<string, unknown>) || (val.secret_refs as Record<string, unknown>) || {};
      const hasPlainEnv = Boolean(val.env && typeof val.env === "object" && Object.keys(val.env as object).length > 0);
      if (val.env && typeof val.env === "object" && !Array.isArray(val.env)) {
        const autoRefs: Record<string, string> = {};
        for (const envKey of Object.keys(val.env as Record<string, unknown>)) {
          autoRefs[envKey] = envKey;
        }
        envRefs = { ...autoRefs, ...envRefs };
      }
      result.push({
        name,
        slug,
        transport,
        trust_level: typeof val.trust_level === "string" ? val.trust_level : "EXPERIMENTAL",
        managed_mode: "PLATFORM",
        hasPlainEnv,
        config: {
          timeout_seconds: timeoutSeconds,
          command: val.command,
          args: Array.isArray(val.args) ? val.args.map(String) : [],
          ...(typeof val.cwd === "string" && val.cwd ? { cwd: val.cwd } : {}),
          env_refs: envRefs,
        },
      });
    }
  }

  if (result.length === 0) {
    throw new Error("未解析到任何有效的 MCP Server 配置");
  }
  return result;
}

function McpServerFormFields({
  state,
  onChange,
  isEdit = false,
}: {
  state: ServerManualState;
  onChange: (updater: (prev: ServerManualState) => ServerManualState) => void;
  isEdit?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className={cn("grid gap-4", isEdit ? "sm:grid-cols-[2fr_1fr]" : "sm:grid-cols-[2fr_1.5fr_1fr]")}>
        <Field label="显示名称" required>
          <Input
            placeholder="Playwright Browser"
            value={state.name}
            onChange={(event) => onChange((prev) => ({ ...prev, name: event.target.value }))}
          />
        </Field>
        {!isEdit && (
          <Field label="工具命名空间" required hint="小写字母开头,仅 a-z0-9_-">
            <Input
              placeholder="browser"
              value={state.slug}
              onChange={(event) => onChange((prev) => ({ ...prev, slug: event.target.value }))}
            />
          </Field>
        )}
        <Field label="信任等级">
          <Select.Root
            value={state.trust_level}
            onValueChange={(value) => onChange((prev) => ({ ...prev, trust_level: value }))}
          >
            <Select.Trigger aria-label="信任等级">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {TRUST_LEVELS.map((value) => (
                <Select.Item key={value} value={value}>
                  {value}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </Field>
      </div>

      {isEdit ? (
        <p className="text-xs leading-relaxed text-ink-3">
          Slug (<span className="font-mono text-ink-2">{state.slug}</span>) 与 Transport (
          <span className="font-mono text-ink-2">{state.transport}</span>) 不可修改；修改配置将生成新 Revision，保存后请重新“测试”连接再启用。
        </p>
      ) : (
        <Field label="Transport">
          <Select.Root
            value={state.transport}
            onValueChange={(value) =>
              onChange((prev) => ({ ...prev, transport: value as "STDIO" | "STREAMABLE_HTTP" }))
            }
          >
            <Select.Trigger aria-label="Transport">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="STDIO">STDIO · 本机进程（仅管理端）</Select.Item>
              <Select.Item value="STREAMABLE_HTTP">Streamable HTTP</Select.Item>
            </Select.Content>
          </Select.Root>
        </Field>
      )}

      {state.transport === "STREAMABLE_HTTP" ? (
        <Field label="Endpoint URL" required>
          <Input
            placeholder="https://mcp.example.com/mcp"
            value={state.url}
            onChange={(event) => onChange((prev) => ({ ...prev, url: event.target.value }))}
          />
        </Field>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-[1fr_1.6fr]">
            <Field label="可执行文件" required>
              <Input
                placeholder="npx / uvx / node"
                value={state.command}
                onChange={(event) => onChange((prev) => ({ ...prev, command: event.target.value }))}
              />
            </Field>
            <Field label="工作目录" hint="可选,必须是已有目录">
              <Input
                value={state.cwd}
                onChange={(event) => onChange((prev) => ({ ...prev, cwd: event.target.value }))}
              />
            </Field>
          </div>

          <Field label="启动参数 (Args)">
            <div className="flex flex-col gap-2">
              {state.argsList.map((arg, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    className="font-mono text-xs"
                    placeholder={`参数 #${index + 1}`}
                    value={arg}
                    onChange={(event) =>
                      onChange((prev) => {
                        const next = [...prev.argsList];
                        next[index] = event.target.value;
                        return { ...prev, argsList: next };
                      })
                    }
                  />
                  <IconButton
                    label="移除参数"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        argsList: prev.argsList.filter((_, i) => i !== index),
                      }))
                    }
                  >
                    <Trash2 className="size-3.5" />
                  </IconButton>
                </div>
              ))}
              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => onChange((prev) => ({ ...prev, argsList: [...prev.argsList, ""] }))}
                >
                  <Plus className="size-3.5" />
                  添加参数
                </Button>
              </div>
            </div>
          </Field>
        </>
      )}

      <div className="grid gap-4 sm:grid-cols-[1fr_2.4fr]">
        <Field label="超时(秒)">
          <Input
            type="number"
            min={1}
            max={3600}
            value={state.timeout_seconds}
            onChange={(event) =>
              onChange((prev) => ({ ...prev, timeout_seconds: Number(event.target.value) || 120 }))
            }
          />
        </Field>
        <Field
          label={state.transport === "STREAMABLE_HTTP" ? "Header → 环境变量映射" : "Env → 环境变量映射"}
          hint="仅管理员控制台支持配置专用密钥环境变量（须以 PENAI_MCP_SECRET_ 开头）；工作台令牌创建外部 HTTPS MCP 请留空"
        >
          <div className="flex flex-col gap-2">
            {state.secretRefs.map((entry, index) => (
              <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                <Input
                  className="font-mono text-xs"
                  placeholder="目标键名"
                  value={entry.key}
                  onChange={(event) =>
                    onChange((prev) => {
                      const next = [...prev.secretRefs];
                      next[index] = { ...next[index], key: event.target.value };
                      return { ...prev, secretRefs: next };
                    })
                  }
                />
                <Input
                  className="font-mono text-xs"
                  placeholder="环境变量名"
                  value={entry.value}
                  onChange={(event) =>
                    onChange((prev) => {
                      const next = [...prev.secretRefs];
                      next[index] = { ...next[index], value: event.target.value };
                      return { ...prev, secretRefs: next };
                    })
                  }
                />
                <IconButton
                  label="移除映射"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      secretRefs: prev.secretRefs.filter((_, i) => i !== index),
                    }))
                  }
                >
                  <Trash2 className="size-3.5" />
                </IconButton>
              </div>
            ))}
            <div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    secretRefs: [...prev.secretRefs, { key: "", value: "" }],
                  }))
                }
              >
                <Plus className="size-3.5" />
                添加环境变量映射
              </Button>
            </div>
          </div>
        </Field>
      </div>
    </div>
  );
}

const DEFAULT_MANUAL_STATE: ServerManualState = {
  name: "",
  slug: "",
  transport: "STDIO",
  trust_level: "EXPERIMENTAL",
  timeout_seconds: 120,
  url: "",
  command: "",
  cwd: "",
  argsList: [],
  secretRefs: [],
};

export function CreateServerModal({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [mode, setMode] = useState<"json" | "manual">("json");
  const [jsonConfig, setJsonConfig] = useState("");
  const [form, setForm] = useState<ServerManualState>(DEFAULT_MANUAL_STATE);
  const [batchResults, setBatchResults] = useState<Array<{ slug: string; ok: boolean; error?: string }>>([]);

  useEffect(() => {
    if (!open) {
      setBatchResults([]);
      setJsonConfig("");
      setForm(DEFAULT_MANUAL_STATE);
      setMode("json");
    }
  }, [open]);

  const jsonPreview = useMemo(() => {
    if (!jsonConfig.trim()) return null;
    try {
      const parsed = parseJsonMcp(jsonConfig);
      return { ok: true as const, items: parsed };
    } catch (error) {
      return { ok: false as const, error: error instanceof Error ? error.message : "JSON 解析失败" };
    }
  }, [jsonConfig]);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (mode === "json") {
        const serversToCreate = parseJsonMcp(jsonConfig);
        const results: Array<{ slug: string; ok: boolean; error?: string }> = [];
        for (const item of serversToCreate) {
          const { hasPlainEnv: _drop, ...payload } = item;
          try {
            await api.post("/api/mcp/servers", payload);
            results.push({ slug: item.slug, ok: true });
          } catch (error) {
            results.push({ slug: item.slug, ok: false, error: apiErrorMessage(error, "注册失败") });
          }
        }
        setBatchResults(results);
        const succeeded = results.filter((r) => r.ok).length;
        const failed = results.filter((r) => !r.ok);
        if (succeeded > 0) onCreated();
        if (failed.length > 0) {
          throw new Error(`${succeeded} 个成功，${failed.length} 个失败：${failed[0].slug} (${failed[0].error})`);
        }
        return { message: `成功登记 ${succeeded} 个 MCP Server，连接验证后再启用` };
      }
      if (!form.name.trim() || !form.slug.trim()) {
        throw new Error("请填写显示名称和工具命名空间");
      }
      const config = buildConfigFromState(form);
      await api.post("/api/mcp/servers", {
        name: form.name.trim(),
        slug: form.slug.trim(),
        transport: form.transport,
        trust_level: form.trust_level,
        managed_mode: "PLATFORM",
        config,
      });
      return { message: "MCP Server 已登记，连接验证后再启用" };
    },
    onSuccess: ({ message }) => {
      toast.success(message);
      onCreated();
      onOpenChange(false);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : apiErrorMessage(error, "注册失败")),
  });

  const segCls = (active: boolean) =>
    cn(
      "flex-1 cursor-pointer rounded-[7px] px-3 py-2 text-center text-xs transition-colors",
      active ? "bg-accent-soft font-medium text-accent" : "text-ink-2 hover:text-ink",
    );

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="注册 MCP Server"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button variant="primary" disabled={createMutation.isPending} onClick={() => createMutation.mutate()}>
            {mode === "json" ? "解析并注册" : "确认注册"}
          </Button>
        </>
      }
    >
      <div className="flex gap-1 rounded-sm border border-line bg-canvas p-1">
        <button type="button" aria-pressed={mode === "json"} onClick={() => setMode("json")} className={segCls(mode === "json")}>
          JSON 快捷导入
        </button>
        <button type="button" aria-pressed={mode === "manual"} onClick={() => setMode("manual")} className={segCls(mode === "manual")}>
          手动配置表单
        </button>
      </div>

      {mode === "json" ? (
        <div className="mt-4 flex flex-col gap-3">
          <Field
            label="MCP 配置文件 JSON"
            required
            hint='支持 { "mcpServers": { ... } } 标准格式或单个 server 对象'
          >
            <Textarea
              className="font-mono text-xs"
              rows={10}
              spellCheck={false}
              value={jsonConfig}
              onChange={(event) => setJsonConfig(event.target.value)}
              placeholder={JSON.stringify(
                { mcpServers: { "chrome-devtools": { command: "npx", args: ["chrome-devtools-mcp@latest"] } } },
                null,
                2,
              )}
            />
          </Field>

          {jsonPreview && (
            <div className="rounded-md border border-line bg-canvas p-3 text-xs">
              {jsonPreview.ok ? (
                <div className="flex flex-col gap-2">
                  <div className="font-medium text-ink">解析预览（共 {jsonPreview.items.length} 个 Server）</div>
                  {jsonPreview.items.some((item) => item.hasPlainEnv) && (
                    <div className="flex items-start gap-2 rounded-sm border border-warn/40 bg-warn/10 px-2.5 py-2 text-[11.5px] text-warn">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                      <span>
                        检测到配置包含明文 <code className="font-mono">env</code> 字段：出于安全策略，导入仅保留环境变量名映射（<code className="font-mono">env_refs</code>），请在系统配置的「环境变量」中录入真实密钥值。
                      </span>
                    </div>
                  )}
                  <ul className="flex flex-col gap-1 text-ink-2">
                    {jsonPreview.items.map((item) => (
                      <li key={item.slug} className="flex items-center justify-between gap-2 font-mono text-[11.5px]">
                        <span>
                          {item.name} ({item.slug})
                        </span>
                        <span className="text-ink-3">{item.transport}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="text-danger">{jsonPreview.error}</div>
              )}
            </div>
          )}

          {batchResults.length > 0 && (
            <div className="rounded-md border border-line bg-canvas p-3 text-xs">
              <div className="mb-1.5 font-medium text-ink">导入结果明细</div>
              <ul className="flex flex-col gap-1">
                {batchResults.map((res) => (
                  <li key={res.slug} className="flex items-center gap-2 font-mono text-[11.5px]">
                    {res.ok ? (
                      <CheckCircle2 className="size-3.5 text-ok shrink-0" />
                    ) : (
                      <XCircle className="size-3.5 text-danger shrink-0" />
                    )}
                    <span className="text-ink">{res.slug}</span>
                    {res.error && <span className="text-danger">· {res.error}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4">
          <McpServerFormFields state={form} onChange={setForm} />
        </div>
      )}
    </Modal>
  );
}

export function EditServerModal({
  editing,
  onClose,
  onSaved,
}: {
  editing?: McpServer;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [view, setView] = useState<"form" | "json">("form");
  const [form, setForm] = useState<ServerManualState>(DEFAULT_MANUAL_STATE);
  const [rawJson, setRawJson] = useState("{}");

  useEffect(() => {
    if (!editing) return;
    setView("form");
    setForm(stateFromServer(editing));
    setRawJson(JSON.stringify(editing.config ?? {}, null, 2));
  }, [editing]);

  const jsonError = useMemo(() => {
    if (view !== "json") return null;
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "配置必须是 JSON 对象";
      return null;
    } catch {
      return "JSON 语法不合法";
    }
  }, [rawJson, view]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!editing) return false;
      const parsedConfig =
        view === "json" ? (JSON.parse(rawJson) as Record<string, unknown>) : buildConfigFromState(form);
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        trust_level: form.trust_level,
      };
      if (!form.name.trim()) throw new Error("显示名称不能为空");
      if (JSON.stringify(parsedConfig) !== JSON.stringify(editing.config ?? {})) {
        payload.config = parsedConfig;
      }
      await api.patch(`/api/mcp/servers/${editing.id}`, payload);
      return payload.config != null;
    },
    onSuccess: (configChanged) => {
      toast.success(configChanged ? "已保存，配置变更已生成新 Revision（重新测试连接后再启用）" : "已保存");
      onSaved();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : apiErrorMessage(error, "保存失败")),
  });

  const switchView = (next: "form" | "json") => {
    if (next === view) return;
    if (next === "json") {
      try {
        setRawJson(JSON.stringify(buildConfigFromState(form), null, 2));
      } catch {
        // 表单尚不完整时保留现有 JSON 文本
      }
    } else if (editing) {
      try {
        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        setForm(stateFromServer({ ...editing, config: parsed }));
      } catch {
        toast.error("JSON 语法错误，无法切回表单视图");
        return;
      }
    }
    setView(next);
  };

  const segCls = (active: boolean) =>
    cn(
      "flex-1 cursor-pointer rounded-[7px] px-3 py-1.5 text-center text-xs transition-colors",
      active ? "bg-accent-soft font-medium text-accent" : "text-ink-2 hover:text-ink",
    );

  return (
    <Modal
      open={Boolean(editing)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={editing ? `编辑 MCP Server · mcp__${editing.slug}__*` : "编辑 MCP Server"}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button
            variant="primary"
            disabled={saveMutation.isPending || Boolean(jsonError)}
            onClick={() => saveMutation.mutate()}
          >
            保存
          </Button>
        </>
      }
    >
      {editing && (
        <div className="flex flex-col gap-4">
          <div className="flex gap-1 rounded-sm border border-line bg-canvas p-1">
            <button type="button" aria-pressed={view === "form"} onClick={() => switchView("form")} className={segCls(view === "form")}>
              结构化表单
            </button>
            <button type="button" aria-pressed={view === "json"} onClick={() => switchView("json")} className={segCls(view === "json")}>
              高级 JSON 视图
            </button>
          </div>
          {view === "form" ? (
            <McpServerFormFields state={form} onChange={setForm} isEdit />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                <Field label="显示名称" required>
                  <Input
                    value={form.name}
                    onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                  />
                </Field>
                <Field label="信任等级">
                  <Select.Root
                    value={form.trust_level}
                    onValueChange={(value) => setForm((prev) => ({ ...prev, trust_level: value }))}
                  >
                    <Select.Trigger aria-label="信任等级">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      {TRUST_LEVELS.map((value) => (
                        <Select.Item key={value} value={value}>
                          {value}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select.Root>
                </Field>
              </div>
              <Field label="配置 JSON" required error={jsonError ?? undefined}>
                <Textarea
                  className="font-mono text-xs"
                  rows={12}
                  spellCheck={false}
                  value={rawJson}
                  onChange={(event) => setRawJson(event.target.value)}
                />
              </Field>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
