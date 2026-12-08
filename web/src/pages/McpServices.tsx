import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plug, Plus, RotateCw, Search, Trash2, X } from "lucide-react";
import api from "../api/client";
import type { McpCapability, McpInvocation, McpServer, McpSession } from "../api/types";
import { LIVE } from "../ui/query";
import {
  Button,
  ConfirmButton,
  Drawer,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  MetricStrip,
  PageHeader,
  Pager,
  RowAction,
  Skeleton,
  Spinner,
  StatusPill,
  TBody,
  TD,
  TH,
  THead,
  Table,
  Tabs,
  TR,
  toast,
} from "../ui";
import { fmtTime } from "../ui/format";
import { apiErrorMessage } from "../api/errors";
import { CreateServerModal, EditServerModal } from "../components/mcp/McpServerModals";

const TABLE_PAGE_SIZE = 20;

function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[11.5px] text-ink-2">{children}</span>;
}

function JsonPre({ value }: { value: unknown }) {
  return (
    <pre className="max-h-80 overflow-auto rounded-sm border border-line bg-log p-3.5 font-mono text-xs leading-relaxed text-ink-2">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function mcpPill(value?: string | null) {
  if (!value) return <span className="text-ink-3">—</span>;
  const toneMap: Record<string, "ok" | "run" | "wait" | "fail" | "idle"> = {
    ENABLED: "ok",
    HEALTHY: "ok",
    ACTIVE: "run",
    DISABLED: "idle",
    UNHEALTHY: "fail",
    DEGRADED: "wait",
    COMPLETED: "ok",
    FAILED: "fail",
    RUNNING: "run",
    ERROR: "fail",
    TERMINATED: "idle",
  };
  const tone = toneMap[value] ?? "idle";
  return <StatusPill tone={tone} label={value} pulse={false} />;
}

export default function McpServices() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"servers" | "sessions" | "invocations">("servers");
  const [sessionPage, setSessionPage] = useState(1);
  const [invocationPage, setInvocationPage] = useState(1);
  const [selectedInvocation, setSelectedInvocation] = useState<McpInvocation | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<McpServer>();
  const [selected, setSelected] = useState<McpServer>();
  const [testingIds, setTestingIds] = useState<Set<number>>(new Set());

  const serversQuery = useQuery({
    queryKey: ["mcp-servers"],
    queryFn: async ({ signal }) => (await api.get<McpServer[]>("/api/mcp/servers", { signal })).data,
    refetchInterval: LIVE.slow,
  });

  const sessionsQuery = useQuery({
    queryKey: ["mcp-sessions"],
    queryFn: async ({ signal }) => (await api.get<McpSession[]>("/api/mcp/sessions", { signal })).data,
    refetchInterval: activeTab === "sessions" ? LIVE.normal : LIVE.slow,
  });

  const invocationsQuery = useQuery({
    queryKey: ["mcp-invocations"],
    queryFn: async ({ signal }) => (await api.get<McpInvocation[]>("/api/mcp/invocations", { signal })).data,
    enabled: activeTab === "invocations",
    refetchInterval: activeTab === "invocations" ? LIVE.slow : false,
  });

  const servers = serversQuery.data ?? [];
  const sessions = sessionsQuery.data ?? [];
  const invocations = invocationsQuery.data ?? [];

  const capabilityQuery = useQuery({
    queryKey: ["mcp-capabilities", selected?.id],
    enabled: selected != null,
    queryFn: async ({ signal }) =>
      (await api.get<McpCapability | null>(`/api/mcp/servers/${selected!.id}/capabilities`, { signal })).data,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["mcp-servers"] });
    void queryClient.invalidateQueries({ queryKey: ["mcp-sessions"] });
    void queryClient.invalidateQueries({ queryKey: ["mcp-invocations"] });
  };

  const testMutation = useMutation({
    mutationFn: (server: McpServer) =>
      api.post<McpCapability>(`/api/mcp/servers/${server.id}/test-connection`, undefined, { timeout: 60_000 }),
    onMutate: (server) => {
      setTestingIds((prev) => new Set(prev).add(server.id));
    },
    onSuccess: ({ data }, server) => {
      queryClient.setQueryData(["mcp-capabilities", server.id], data);
      setSelected(server);
      toast.success(`连接成功，发现 ${Array.isArray(data?.tools) ? data.tools.length : 0} 个工具`);
      invalidateAll();
    },
    onError: (error, server) => {
      toast.error(`${server.name} 连接测试失败：${apiErrorMessage(error, "连接超时或不可达")}`);
      invalidateAll();
    },
    onSettled: (_data, _error, server) => {
      setTestingIds((prev) => {
        const next = new Set(prev);
        next.delete(server.id);
        return next;
      });
    },
  });

  const setStatusMutation = useMutation({
    mutationFn: ({ server, status }: { server: McpServer; status: string }) =>
      api.patch(`/api/mcp/servers/${server.id}`, { status }),
    onSuccess: (_data, variables) => {
      toast.success(`Server 已${variables.status === "ENABLED" ? "启用" : "停用"}`);
      invalidateAll();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "状态更新失败")),
  });

  const deleteMutation = useMutation({
    mutationFn: (server: McpServer) => api.delete(`/api/mcp/servers/${server.id}`),
    onSuccess: (_data, server) => {
      toast.success("MCP Server 已删除");
      if (selected?.id === server.id) setSelected(undefined);
      invalidateAll();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "删除失败")),
  });

  const terminateMutation = useMutation({
    mutationFn: (session: McpSession) => api.post(`/api/mcp/sessions/${session.id}/terminate`),
    onSuccess: () => {
      toast.success("Session 已终止");
      invalidateAll();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "终止失败")),
  });

  const healthy = servers.filter((item) => item.health_status === "HEALTHY").length;
  const tools = servers.reduce((sum, item) => sum + item.tool_count, 0);
  const activeSessions = sessions.filter((item) => item.status === "ACTIVE").length;

  const filteredServers = useMemo(() => {
    if (!search) return servers;
    const q = search.toLowerCase();
    return servers.filter(
      (s) => s.name.toLowerCase().includes(q) || s.slug.toLowerCase().includes(q) || s.transport?.toLowerCase().includes(q),
    );
  }, [servers, search]);

  const filteredSessions = useMemo(() => {
    if (!search) return sessions;
    const q = search.toLowerCase();
    return sessions.filter(
      (s) => String(s.server_id).includes(q) || String(s.project_id).includes(q) || s.status?.toLowerCase().includes(q),
    );
  }, [sessions, search]);

  const filteredInvocations = useMemo(() => {
    if (!search) return invocations;
    const q = search.toLowerCase();
    return invocations.filter((i) => i.tool_name?.toLowerCase().includes(q) || i.status?.toLowerCase().includes(q));
  }, [invocations, search]);

  useEffect(() => {
    setSessionPage(1);
    setInvocationPage(1);
  }, [search]);

  const pagedSessions = filteredSessions.slice((sessionPage - 1) * TABLE_PAGE_SIZE, sessionPage * TABLE_PAGE_SIZE);
  const pagedInvocations = filteredInvocations.slice(
    (invocationPage - 1) * TABLE_PAGE_SIZE,
    invocationPage * TABLE_PAGE_SIZE,
  );
  const capability = capabilityQuery.data;

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5">
      <PageHeader
        title="MCP 服务控制台"
        description="浏览器 MCP 由系统强制启用；其余 MCP 可注册、验证连接后启用与管理"
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" />
              <Input
                className="w-full pl-8"
                placeholder="搜索 Server / 工具 / 命令…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="搜索 MCP"
              />
            </div>
            <IconButton label="刷新" onClick={() => invalidateAll()}>
              <RotateCw className={serversQuery.isFetching || sessionsQuery.isFetching ? "size-4 animate-spin" : "size-4"} />
            </IconButton>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus />
              注册 Server
            </Button>
          </div>
        }
      />

      <MetricStrip
        columns="grid-cols-2 md:grid-cols-4"
        items={[
          { label: "已注册 Server", value: servers.length, hint: `${healthy} 个健康在线`, tone: "accent" },
          { label: "注册工具能力", value: tools, hint: "可用工具快照", tone: "ok" },
          { label: "活动会话连接", value: activeSessions, hint: "当前活跃 Session" },
          { label: "累计工具调用", value: invocationsQuery.data ? invocations.length : "—", hint: "自动化执行调用" },
        ]}
      />

      <Tabs.Root value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
        <Tabs.List>
          <Tabs.Trigger value="servers">Servers</Tabs.Trigger>
          <Tabs.Trigger value="sessions">Sessions {activeSessions}</Tabs.Trigger>
          <Tabs.Trigger value="invocations">调用审计</Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="servers" className="pt-4">
          {serversQuery.isError ? (
            <ErrorState title="MCP Server 列表加载失败" error={serversQuery.error} onRetry={() => void serversQuery.refetch()} />
          ) : serversQuery.isPending ? (
            <SkeletonRows />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>MCP Server</TH>
                  <TH className="w-40">Transport</TH>
                  <TH className="w-28">运行状态</TH>
                  <TH className="w-28">健康</TH>
                  <TH className="w-16 text-right">Tools</TH>
                  <TH className="w-16 text-right">绑定</TH>
                  <TH className="w-20 text-right">Session</TH>
                  <TH className="w-80">操作</TH>
                </TR>
              </THead>
              <TBody>
                {filteredServers.length === 0 && (
                  <TR>
                    <TD colSpan={8} className="whitespace-normal">
                      <EmptyState icon={Plug} title="暂无 MCP Server" description="注册 Server 或使用 JSON 快捷导入；连接验证通过后再启用。" />
                    </TD>
                  </TR>
                )}
                {filteredServers.map((server) => {
                  const isTesting = testingIds.has(server.id);
                  return (
                    <TR key={server.id}>
                      <TD>
                        <button
                          type="button"
                          onClick={() => setSelected(server)}
                          className="flex cursor-pointer items-center gap-2.5 text-left"
                        >
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-hover text-ink-3">
                            <Plug className="size-3.5" />
                          </span>
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink transition-colors hover:text-accent">
                              {server.name}
                              {server.is_system && <StatusPill tone="run" label="系统内置" pulse={false} />}
                            </span>
                            <span className="mt-0.5 block truncate font-mono text-[11px] text-ink-3">
                              mcp__{server.slug}__* · revision {server.revision}
                            </span>
                          </span>
                        </button>
                      </TD>
                      <TD>
                        <Mono>{server.transport}</Mono>
                      </TD>
                      <TD>{mcpPill(server.status)}</TD>
                      <TD>{mcpPill(server.health_status)}</TD>
                      <TD className="text-right tabular-nums text-ink-2">{server.tool_count}</TD>
                      <TD className="text-right tabular-nums text-ink-2">{server.binding_count}</TD>
                      <TD className="text-right tabular-nums text-ink-2">{server.active_session_count}</TD>
                      <TD>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isTesting}
                            onClick={() => testMutation.mutate(server)}
                          >
                            {isTesting ? (
                              <>
                                <Spinner className="size-3" />
                                测试中…
                              </>
                            ) : (
                              "测试"
                            )}
                          </Button>
                          {server.is_mandatory ? (
                            <StatusPill tone="run" label="强制启用" pulse={false} />
                          ) : server.status === "ENABLED" ? (
                            <ConfirmButton
                              variant="danger"
                              size="sm"
                              confirm={{
                                title: `停用 MCP Server「${server.name}」?`,
                                description: `停用后其已绑定的 ${server.binding_count} 个项目及 ${server.active_session_count} 个活跃会话将无法继续调用该服务。`,
                                confirmText: "确认停用",
                                danger: true,
                              }}
                              onConfirm={() => setStatusMutation.mutateAsync({ server, status: "DISABLED" })}
                            >
                              停用
                            </ConfirmButton>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={server.health_status !== "HEALTHY" || setStatusMutation.isPending}
                              onClick={() => setStatusMutation.mutate({ server, status: "ENABLED" })}
                            >
                              启用
                            </Button>
                          )}
                          {!server.is_system && (
                            <RowAction label="编辑 Server" onClick={() => setEditing(server)}>
                              <Pencil />
                            </RowAction>
                          )}
                          {!server.is_system && (
                            <RowAction
                              label="删除 Server"
                              danger
                              confirm={{
                                title: `删除 MCP Server「${server.name}」?`,
                                description: `将一并删除其所有 Revision、能力快照、项目绑定与会话记录${server.binding_count ? `(当前有 ${server.binding_count} 个项目绑定)` : ""}。此操作不可撤销。`,
                                confirmText: "删除",
                                danger: true,
                              }}
                              onConfirm={() => deleteMutation.mutate(server)}
                            >
                              <Trash2 />
                            </RowAction>
                          )}
                        </div>
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </Tabs.Content>

        <Tabs.Content value="sessions" className="pt-4">
          {sessionsQuery.isError ? (
            <ErrorState title="Session 列表加载失败" error={sessionsQuery.error} onRetry={() => void sessionsQuery.refetch()} />
          ) : (
            <Table
              footer={
                filteredSessions.length > TABLE_PAGE_SIZE ? (
                  <Pager
                    page={sessionPage}
                    pageSize={TABLE_PAGE_SIZE}
                    total={filteredSessions.length}
                    onPageChange={setSessionPage}
                  />
                ) : undefined
              }
            >
              <THead>
                <TR>
                  <TH className="w-16">ID</TH>
                  <TH className="w-20">Server</TH>
                  <TH className="w-20">Project</TH>
                  <TH>Task / Experiment</TH>
                  <TH className="w-28">状态</TH>
                  <TH className="w-44">最后活动</TH>
                  <TH className="w-16" />
                </TR>
              </THead>
              <TBody>
                {pagedSessions.map((item) => {
                  const isSystemSession = servers.some((server) => server.id === item.server_id && server.is_mandatory);
                  return (
                    <TR key={item.id}>
                      <TD>
                        <Mono>#{item.id}</Mono>
                      </TD>
                      <TD className="text-ink-2">{item.server_id}</TD>
                      <TD className="text-ink-2">{item.project_id ?? "—"}</TD>
                      <TD>
                        <Mono>
                          {item.task_id ?? "—"} / {item.experiment_id ?? "—"}
                        </Mono>
                      </TD>
                      <TD>{mcpPill(item.status)}</TD>
                      <TD className="text-xs tabular-nums text-ink-3">{fmtTime(item.last_active_at)}</TD>
                      <TD>
                        <RowAction
                          label={isSystemSession ? "系统浏览器会话由任务生命周期自动管理" : "终止会话"}
                          disabled={item.status !== "ACTIVE" || isSystemSession || terminateMutation.isPending}
                          onClick={() => terminateMutation.mutate(item)}
                        >
                          <X />
                        </RowAction>
                      </TD>
                    </TR>
                  );
                })}
                {pagedSessions.length === 0 && (
                  <TR>
                    <TD colSpan={7} className="whitespace-normal">
                      <EmptyState title="暂无会话" className="border-0 py-6" dashed={false} />
                    </TD>
                  </TR>
                )}
              </TBody>
            </Table>
          )}
        </Tabs.Content>

        <Tabs.Content value="invocations" className="pt-4">
          {invocationsQuery.isError ? (
            <ErrorState title="调用审计加载失败" error={invocationsQuery.error} onRetry={() => void invocationsQuery.refetch()} />
          ) : invocationsQuery.isPending ? (
            <SkeletonRows />
          ) : (
            <Table
              footer={
                filteredInvocations.length > TABLE_PAGE_SIZE ? (
                  <Pager
                    page={invocationPage}
                    pageSize={TABLE_PAGE_SIZE}
                    total={filteredInvocations.length}
                    onPageChange={setInvocationPage}
                  />
                ) : undefined
              }
            >
              <THead>
                <TR>
                  <TH className="w-16">ID</TH>
                  <TH className="w-20">Session</TH>
                  <TH>Tool</TH>
                  <TH className="w-28">状态</TH>
                  <TH className="w-44">时间</TH>
                </TR>
              </THead>
              <TBody>
                {pagedInvocations.map((item) => (
                  <TR
                    key={item.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedInvocation(item)}
                  >
                    <TD>
                      <Mono>#{item.id}</Mono>
                    </TD>
                    <TD className="text-ink-2">{item.session_id}</TD>
                    <TD>
                      <Mono>{item.tool_name}</Mono>
                    </TD>
                    <TD>{mcpPill(item.status)}</TD>
                    <TD className="text-xs tabular-nums text-ink-3">{fmtTime(item.started_at)}</TD>
                  </TR>
                ))}
                {pagedInvocations.length === 0 && (
                  <TR>
                    <TD colSpan={5} className="whitespace-normal">
                      <EmptyState title="暂无调用记录" className="border-0 py-6" dashed={false} />
                    </TD>
                  </TR>
                )}
              </TBody>
            </Table>
          )}
        </Tabs.Content>
      </Tabs.Root>

      <CreateServerModal open={createOpen} onOpenChange={setCreateOpen} onCreated={invalidateAll} />

      <EditServerModal
        editing={editing}
        onClose={() => setEditing(undefined)}
        onSaved={() => {
          setEditing(undefined);
          invalidateAll();
        }}
      />

      {/* Server 详情抽屉 */}
      <Drawer
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(undefined);
        }}
        width={840}
        title={selected ? `${selected.name} · mcp__${selected.slug}__*` : "MCP Server"}
      >
        {selected && (
          <div className="flex flex-col gap-4">
            <dl className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
              {[
                ["Transport", selected.transport],
                ["Revision", String(selected.revision ?? "—")],
                ["Status", selected.status],
                ["Health", selected.health_status],
                ["Trust", selected.trust_level],
                ["Last connected", fmtTime(selected.last_connected_at || undefined)],
              ].map(([label, value]) => (
                <div key={label} className="flex gap-2 border-b border-line py-1.5">
                  <dt className="w-28 shrink-0 text-ink-3">{label}</dt>
                  <dd className="min-w-0 flex-1 break-all text-ink-2">{value}</dd>
                </div>
              ))}
              {selected.is_system && (
                <div className="flex gap-2 border-b border-line py-1.5 sm:col-span-2">
                  <dt className="w-28 shrink-0 text-ink-3">平台策略</dt>
                  <dd>
                    <StatusPill tone="run" label="内置 · 默认绑定 · 不可停用/删除/解绑" pulse={false} />
                  </dd>
                </div>
              )}
            </dl>
            {selected.last_error && (
              <div className="rounded-md border border-danger/30 bg-sev-critical/10 px-3.5 py-2.5 font-mono text-xs text-danger">
                {selected.last_error}
              </div>
            )}
            <div>
              <div className="mb-2 text-[11px] tracking-wide text-ink-3">配置</div>
              <JsonPre value={selected.config} />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] tracking-wide text-ink-3">CAPABILITY SNAPSHOT</span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={testingIds.has(selected.id)}
                  onClick={() => testMutation.mutate(selected)}
                >
                  {testingIds.has(selected.id) ? "探测中…" : "重新探测能力"}
                </Button>
              </div>
              {capabilityQuery.isPending ? (
                <Skeleton className="h-32" />
              ) : capabilityQuery.isError ? (
                <ErrorState title="能力快照加载失败" error={capabilityQuery.error} onRetry={() => void capabilityQuery.refetch()} />
              ) : !capability ? (
                <EmptyState title="尚无能力快照" description="请先执行连接测试。" dashed={false} />
              ) : (
                <Tabs.Root defaultValue="tools">
                  <Tabs.List>
                    <Tabs.Trigger value="tools">Tools {(capability.tools ?? []).length}</Tabs.Trigger>
                    <Tabs.Trigger value="resources">Resources {(capability.resources ?? []).length}</Tabs.Trigger>
                    <Tabs.Trigger value="raw">Protocol</Tabs.Trigger>
                  </Tabs.List>
                  <Tabs.Content value="tools" className="pt-3">
                    <SimpleRows
                      rows={capability.tools ?? []}
                      columns={[
                        { title: "Name", render: (tool) => <Mono>{String(tool.name)}</Mono> },
                        { title: "Description", render: (tool) => <span className="text-ink-2">{String(tool.description ?? "—")}</span> },
                        {
                          title: "Annotations",
                          render: (tool) =>
                            tool.annotations ? (
                              <span className="rounded-full bg-hover px-2 py-0.5 text-[10.5px] text-ink-2">
                                {Object.keys(tool.annotations as object).join(" · ")}
                              </span>
                            ) : (
                              "—"
                            ),
                        },
                      ]}
                      rowKey={(tool) => String(tool.name)}
                    />
                  </Tabs.Content>
                  <Tabs.Content value="resources" className="pt-3">
                    <JsonPre value={capability.resources} />
                  </Tabs.Content>
                  <Tabs.Content value="raw" className="pt-3">
                    <JsonPre
                      value={{
                        protocol_version: capability.protocol_version,
                        server_info: capability.server_info,
                        capabilities: capability.capabilities,
                        snapshot_hash: capability.snapshot_hash,
                      }}
                    />
                  </Tabs.Content>
                </Tabs.Root>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* 调用审计详情抽屉 */}
      <Drawer
        open={Boolean(selectedInvocation)}
        onOpenChange={(open) => {
          if (!open) setSelectedInvocation(null);
        }}
        width={680}
        title={selectedInvocation ? `调用详情 #${selectedInvocation.id} · ${selectedInvocation.tool_name}` : "调用详情"}
      >
        {selectedInvocation && (
          <div className="flex flex-col gap-4 text-xs">
            <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {[
                ["Session ID", `#${selectedInvocation.session_id}`],
                ["Status", selectedInvocation.status],
                ["开始时间", fmtTime(selectedInvocation.started_at)],
                ["结束时间", fmtTime(selectedInvocation.completed_at)],
              ].map(([label, value]) => (
                <div key={label} className="flex gap-2 border-b border-line py-1.5">
                  <dt className="w-24 shrink-0 text-ink-3">{label}</dt>
                  <dd className="min-w-0 flex-1 break-all text-ink-2">{value}</dd>
                </div>
              ))}
            </dl>
            {selectedInvocation.error && (
              <div className="rounded-md border border-danger/30 bg-sev-critical/10 px-3.5 py-2.5 font-mono text-xs text-danger">
                {selectedInvocation.error}
              </div>
            )}
            <div>
              <div className="mb-1.5 text-[11px] text-ink-3">调用参数 (Arguments)</div>
              <JsonPre value={selectedInvocation.arguments ?? {}} />
            </div>
            <div>
              <div className="mb-1.5 text-[11px] text-ink-3">执行结果 (Result)</div>
              <JsonPre value={selectedInvocation.result ?? {}} />
            </div>
            {selectedInvocation.scope_decision && (
              <div>
                <div className="mb-1.5 text-[11px] text-ink-3">Scope 判定</div>
                <JsonPre value={selectedInvocation.scope_decision} />
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-sm bg-hover" />
      ))}
    </div>
  );
}

function SimpleRows<T>({
  rows,
  columns,
  rowKey,
}: {
  rows: T[];
  columns: Array<{ title: string; render: (row: T) => ReactNode }>;
  rowKey: (row: T) => string;
}) {
  if (rows.length === 0) return <EmptyState title="暂无数据" className="border-0 py-6" dashed={false} />;
  return (
    <Table>
      <THead>
        <TR>
          {columns.map((column) => (
            <TH key={column.title}>{column.title}</TH>
          ))}
        </TR>
      </THead>
      <TBody>
        {rows.map((row) => (
          <TR key={rowKey(row)}>
            {columns.map((column) => (
              <TD key={column.title}>{column.render(row)}</TD>
            ))}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
