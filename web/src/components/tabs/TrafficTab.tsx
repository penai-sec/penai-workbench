import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Code, Download, Globe, RefreshCw, Search, ShieldAlert, Upload } from "lucide-react";
import {
  fetchTaskTcpConnections,
  fetchTaskTraffic,
  fetchTrafficDetail,
  importTaskTraffic,
  type HttpTrafficDetailResponse,
  type HttpTrafficItem,
  type PassiveTrafficFinding,
} from "../../api/traffic";
import { apiErrorMessage } from "../../api/errors";
import {
  Button,
  Checkbox,
  Drawer,
  ErrorState,
  Field,
  Modal,
  NativeSelect,
  Pager,
  SimpleSelect,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  Tabs,
  Textarea,
  toast,
} from "../../ui";
import { cn } from "../../ui/cn";
import { fmtTime } from "../../ui";
import { ActionEntityLink, AssetEntityLink, RouteEntityLink } from "../EntityLinks";

const ALL_OPTION = "__all__";
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const PREVIEW_CHAR_LIMIT = 16000;

function statusTone(status?: number | null): "ok" | "run" | "wait" | "fail" | "idle" {
  if (!status) return "idle";
  if (status >= 200 && status < 300) return "ok";
  if (status >= 300 && status < 400) return "run";
  if (status >= 400 && status < 500) return "wait";
  return "fail";
}

const preCls = "overflow-auto rounded-sm border border-line bg-log p-2.5 font-mono text-xs leading-relaxed text-ink-2";

function downloadTextBlob(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function TruncatedBodyBlock({
  content,
  filename,
  className,
}: {
  content: string;
  filename: string;
  className?: string;
}) {
  const truncated = content.length > PREVIEW_CHAR_LIMIT;
  const preview = truncated ? `${content.slice(0, PREVIEW_CHAR_LIMIT)}\n\n…（已截断，仅预览前 ${PREVIEW_CHAR_LIMIT.toLocaleString()} 字符，共 ${content.length.toLocaleString()} 字符）` : content;
  return (
    <div className="space-y-1.5">
      <pre className={cn(preCls, className)}>{preview}</pre>
      {truncated && (
        <Button size="sm" variant="ghost" onClick={() => downloadTextBlob(filename, content)}>
          <Download className="size-3.5" />
          下载完整报文 ({content.length.toLocaleString()} 字符)
        </Button>
      )}
    </div>
  );
}

function HttpTrafficView({ taskId }: { taskId: number }) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [searchInput, setSearchInput] = useState("");
  const [hostInput, setHostInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [appliedHost, setAppliedHost] = useState("");
  const [selectedScheme, setSelectedScheme] = useState<string>(ALL_OPTION);
  const [selectedMethod, setSelectedMethod] = useState<string>(ALL_OPTION);
  const [selectedStatusCategory, setSelectedStatusCategory] = useState<string>(ALL_OPTION);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedTrafficId, setSelectedTrafficId] = useState<number | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [importFormat, setImportFormat] = useState<"har" | "burp_xml">("har");
  const [importPayload, setImportPayload] = useState("");
  const [runPassiveScan, setRunPassiveScan] = useState(true);
  const [passiveFindings, setPassiveFindings] = useState<PassiveTrafficFinding[]>([]);

  const schemeParam = selectedScheme === ALL_OPTION ? undefined : selectedScheme;
  const methodParam = selectedMethod === ALL_OPTION ? undefined : selectedMethod;
  const statusCategoryParam = selectedStatusCategory === ALL_OPTION ? undefined : selectedStatusCategory;

  const listQuery = useQuery({
    queryKey: [
      "task-traffic-http",
      taskId,
      appliedQuery,
      appliedHost,
      schemeParam,
      methodParam,
      statusCategoryParam,
      page,
      pageSize,
    ],
    queryFn: ({ signal }) =>
      fetchTaskTraffic(
        taskId,
        {
          query: appliedQuery || undefined,
          host: appliedHost || undefined,
          scheme: schemeParam,
          method: methodParam,
          status_category: statusCategoryParam,
          page,
          page_size: pageSize,
        },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  const detailQuery = useQuery<HttpTrafficDetailResponse>({
    queryKey: ["task-traffic-detail", taskId, selectedTrafficId],
    enabled: drawerOpen && selectedTrafficId !== null,
    queryFn: ({ signal }) => fetchTrafficDetail(taskId, selectedTrafficId!, signal),
  });

  const importMutation = useMutation({
    mutationFn: () =>
      importTaskTraffic(taskId, {
        format: importFormat,
        payload: importPayload.trim(),
        run_passive_scan: runPassiveScan,
      }),
    onSuccess: (res) => {
      setPassiveFindings(res.passive_findings || []);
      setImportOpen(false);
      setImportPayload("");
      toast.success(
        `已导入 ${res.imported} 条 HTTP 流量` +
          (res.passive_findings?.length ? `，被动分析发现 ${res.passive_findings.length} 条线索` : ""),
      );
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ["task-traffic-http", taskId] });
    },
    onError: (cause) => toast.error(apiErrorMessage(cause, "流量导入失败")),
  });

  const handleImport = () => {
    if (!importPayload.trim()) {
      toast.error("请先上传文件或粘贴 HAR / Burp XML 报文");
      return;
    }
    importMutation.mutate();
  };

  const applySearch = () => {
    setAppliedQuery(searchInput.trim());
    setAppliedHost(hostInput.trim());
    setPage(1);
  };

  const items = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const detail = detailQuery.data;

  return (
    <div className="py-4">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" />
          <input
            className="h-8.5 w-64 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-8 pr-2.5 text-[13px] text-[var(--text-1)] outline-none transition placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
            placeholder="搜索 URL / 路径 / 内容..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applySearch();
            }}
            aria-label="搜索流量"
          />
        </div>
        <input
          className="h-8.5 w-44 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-[13px] text-[var(--text-1)] outline-none transition placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
          placeholder="过滤目标 Host..."
          value={hostInput}
          onChange={(e) => setHostInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") applySearch();
          }}
          aria-label="过滤目标主机"
        />
        <SimpleSelect
          triggerClassName="w-28"
          placeholder="全部协议"
          value={selectedScheme}
          onValueChange={(value) => {
            setSelectedScheme(value);
            setPage(1);
          }}
          options={[
            { label: "全部协议", value: ALL_OPTION },
            { label: "HTTP", value: "http" },
            { label: "HTTPS", value: "https" },
          ]}
        />
        <SimpleSelect
          triggerClassName="w-28"
          placeholder="全部方法"
          value={selectedMethod}
          onValueChange={(value) => {
            setSelectedMethod(value);
            setPage(1);
          }}
          options={[
            { label: "全部方法", value: ALL_OPTION },
            { label: "GET", value: "GET" },
            { label: "POST", value: "POST" },
            { label: "PUT", value: "PUT" },
            { label: "DELETE", value: "DELETE" },
            { label: "PATCH", value: "PATCH" },
            { label: "HEAD", value: "HEAD" },
            { label: "OPTIONS", value: "OPTIONS" },
          ]}
        />
        <SimpleSelect
          triggerClassName="w-36"
          placeholder="全部状态码"
          value={selectedStatusCategory}
          onValueChange={(value) => {
            setSelectedStatusCategory(value);
            setPage(1);
          }}
          options={[
            { label: "全部状态码", value: ALL_OPTION },
            { label: "2xx 成功", value: "2xx" },
            { label: "3xx 重定向", value: "3xx" },
            { label: "4xx 客户端错误", value: "4xx" },
            { label: "5xx 服务端错误", value: "5xx" },
          ]}
        />
        <Button size="sm" variant="primary" onClick={applySearch}>
          <Search className="size-3.5" />
          查询
        </Button>
        <Button size="sm" variant="secondary" onClick={() => void listQuery.refetch()} disabled={listQuery.isFetching}>
          <RefreshCw className={listQuery.isFetching ? "size-3.5 animate-spin" : "size-3.5"} />
          刷新
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setImportOpen(true)}>
          <Upload className="size-3.5" />
          导入 HAR / Burp
        </Button>
        <span className="ml-auto text-[13px] text-ink-3">
          已捕获 HTTP 流量总计: {total} 条
        </span>
      </div>

      {passiveFindings.length > 0 && (
        <div className="mb-4 rounded-sm border border-warn/40 bg-warn/5 p-3" data-testid="passive-traffic-findings">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink">
            <ShieldAlert className="size-3.5 text-warn" />
            被动流量审计发现 {passiveFindings.length} 条潜在风险线索（零发包）
          </p>
          <ul className="space-y-1.5 text-xs text-ink-2">
            {passiveFindings.map((pf, idx) => (
              <li key={`${pf.rule_id}-${idx}`} className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[11px] font-semibold">{pf.severity}</span>
                <span className="font-medium text-ink">{pf.title}</span>
                <span className="truncate font-mono text-ink-3">{pf.url}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Modal
        open={importOpen}
        onOpenChange={(open) => {
          if (!importMutation.isPending) setImportOpen(open);
        }}
        title="导入 HAR 1.2 / Burp XML 流量"
        size="lg"
        footer={
          <>
            <Button variant="ghost" disabled={importMutation.isPending} onClick={() => setImportOpen(false)}>取消</Button>
            <Button variant="primary" disabled={importMutation.isPending} onClick={handleImport}>
              {importMutation.isPending ? "导入并审计中…" : "确认导入并运行被动扫描"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="导入格式">
              <NativeSelect
                aria-label="流量导入格式"
                value={importFormat}
                onChange={(e) => setImportFormat(e.target.value as "har" | "burp_xml")}
              >
                <option value="har">HAR 1.2 (JSON)</option>
                <option value="burp_xml">Burp Suite XML</option>
              </NativeSelect>
            </Field>
            <Field label="从本地文件选择 (最大 2 MB)">
              <input
                type="file"
                accept=".har,.json,.xml,.txt"
                className="block w-full text-xs text-ink-2 file:mr-2 file:rounded-sm file:border file:border-line file:bg-canvas file:px-2.5 file:py-1 file:text-xs file:text-ink"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > MAX_IMPORT_BYTES) {
                    toast.error("导入文件超过 2 MB 上限，请拆分后上传");
                    e.target.value = "";
                    return;
                  }
                  if (file.name.toLowerCase().endsWith(".xml")) setImportFormat("burp_xml");
                  else setImportFormat("har");
                  const reader = new FileReader();
                  reader.onload = () => setImportPayload(String(reader.result || ""));
                  reader.readAsText(file);
                }}
              />
            </Field>
          </div>
          <Field label="流量正文">
            <Textarea
              rows={8}
              aria-label="HAR 或 Burp XML 报文正文"
              placeholder="粘贴 HAR 1.2 JSON 或 Burp XML 导出内容..."
              value={importPayload}
              onChange={(e) => setImportPayload(e.target.value)}
            />
          </Field>
          <label className="flex items-center gap-2 text-xs text-ink">
            <Checkbox checked={runPassiveScan} onCheckedChange={(v) => setRunPassiveScan(Boolean(v))} />
            导入后立即运行零发包被动脆弱性审计（CORS / Cookie / URL Token / 私钥泄露）
          </label>
        </div>
      </Modal>

      {listQuery.isError && !listQuery.data ? (
        <ErrorState
          message={apiErrorMessage(listQuery.error, "HTTP 流量加载失败")}
          onRetry={() => void listQuery.refetch()}
        />
      ) : (
        <>
          <Table>
            <THead>
              <TR>
                <TH className="w-16">ID</TH>
                <TH className="w-20">方法</TH>
                <TH className="w-20">状态</TH>
                <TH>请求路径与目标</TH>
                <TH className="w-20">大小</TH>
                <TH className="w-20">耗时</TH>
                <TH className="w-36">时间</TH>
                <TH className="w-20" />
              </TR>
            </THead>
            <TBody className={listQuery.isPlaceholderData ? "opacity-60 transition-opacity" : undefined}>
              {listQuery.isPending && items.length === 0 && (
                <TR><TD colSpan={8} className="text-sm text-ink-3">加载中…</TD></TR>
              )}
              {!listQuery.isPending && items.length === 0 && (
                <TR><TD colSpan={8} className="whitespace-normal py-8 text-center text-sm text-ink-3">暂无流量记录</TD></TR>
              )}
              {items.map((record: HttpTrafficItem) => (
                <TR
                  key={record.id}
                  className="cursor-pointer"
                  onClick={() => {
                    setSelectedTrafficId(record.id);
                    setDrawerOpen(true);
                  }}
                >
                  <TD className="text-ink-3">#{record.id}</TD>
                  <TD>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10.5px] font-semibold",
                        record.method.toUpperCase() === "GET"
                          ? "bg-ok/12 text-ok"
                          : record.method.toUpperCase() === "POST"
                            ? "bg-accent-soft text-accent"
                            : "bg-hover text-ink-2",
                      )}
                    >
                      {record.method}
                    </span>
                  </TD>
                  <TD>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums",
                        statusTone(record.status_code) === "ok"
                          ? "bg-ok/12 text-ok"
                          : statusTone(record.status_code) === "run"
                            ? "bg-accent-soft text-accent"
                            : statusTone(record.status_code) === "wait"
                              ? "bg-warn/13 text-warn"
                              : statusTone(record.status_code) === "fail"
                                ? "bg-sev-critical/13 text-danger"
                                : "bg-hover text-ink-3",
                      )}
                    >
                      {record.status_code ?? "ERR"}
                    </span>
                  </TD>
                  <TD className="max-w-0">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">{record.path}</div>
                      <div className="truncate text-xs text-ink-3">{record.url}</div>
                    </div>
                  </TD>
                  <TD className="text-xs tabular-nums text-ink-2">{record.response_size ? `${record.response_size} B` : "-"}</TD>
                  <TD className="text-xs tabular-nums text-ink-2">{record.elapsed_ms} ms</TD>
                  <TD className="text-xs tabular-nums text-ink-3">{fmtTime(record.created_at)}</TD>
                  <TD><span className="text-xs text-accent">查看报文</span></TD>
                </TR>
              ))}
            </TBody>
          </Table>

          {total > 0 && (
            <div className="flex items-center justify-between px-3.5 py-2.5 text-xs text-ink-3">
              <span>第 {page} / {totalPages} 页 · 每页 {pageSize} 条</span>
              <span className="flex gap-1.5">
                <button
                  type="button"
                  className="cursor-pointer rounded-sm border border-line px-2 py-1 transition-colors hover:border-line-strong disabled:opacity-40"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  上一页
                </button>
                <select
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                  className="cursor-pointer rounded-sm border border-line bg-surface px-1.5 py-1 text-xs text-ink-2 outline-none"
                  aria-label="每页条数"
                >
                  {[10, 20, 50, 100].map((size) => (
                    <option key={size} value={size}>{size} 条/页</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="cursor-pointer rounded-sm border border-line px-2 py-1 transition-colors hover:border-line-strong disabled:opacity-40"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  下一页
                </button>
              </span>
            </div>
          )}
        </>
      )}

      <Drawer
        title={
          detail ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className={cn("rounded px-1.5 py-0.5 text-[10.5px] font-semibold", detail.method.toUpperCase() === "GET" ? "bg-ok/12 text-ok" : "bg-accent-soft text-accent")}>{detail.method}</span>
              <span className={cn("rounded px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums", statusTone(detail.status_code) === "ok" ? "bg-ok/12 text-ok" : statusTone(detail.status_code) === "wait" ? "bg-warn/13 text-warn" : "bg-sev-critical/13 text-danger")}>{detail.status_code ?? "ERR"}</span>
              <span>Traffic #{detail.id}</span>
              <span className="text-xs text-ink-3">({detail.elapsed_ms} ms)</span>
              {detail.action_id != null && <ActionEntityLink id={detail.action_id} />}
              {detail.asset_id != null && <AssetEntityLink id={detail.asset_id} />}
            </span>
          ) : (
            "HTTP 报文详情"
          )
        }
        width={780}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      >
        {detailQuery.isPending ? (
          <div className="py-16 text-center text-sm text-ink-3">正在装载报文…</div>
        ) : detailQuery.isError ? (
          <ErrorState
            message={apiErrorMessage(detailQuery.error, "流量报文加载失败")}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detail ? (
          <Tabs.Root defaultValue="structured">
            <Tabs.List>
              <Tabs.Trigger value="structured">结构化报文</Tabs.Trigger>
              <Tabs.Trigger value="raw">原始报文 (Raw HTTP)</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="structured" className="flex flex-col gap-5 pt-4">
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-accent">
                  <Globe className="size-3.5" /> HTTP 请求 (Request)
                </h4>
                <div className="break-all text-[13px] text-ink"><strong>URL:</strong> {detail.url}</div>
                <div className="mt-2">
                  <div className="text-xs font-medium text-ink-2">请求头 (Headers):</div>
                  <pre className={preCls}>{detail.request_headers ? JSON.stringify(detail.request_headers, null, 2) : "无"}</pre>
                </div>
                {detail.request_body && (
                  <div className="mt-2">
                    <div className="text-xs font-medium text-ink-2">请求体 (Body):</div>
                    <TruncatedBodyBlock
                      content={detail.request_body}
                      filename={`traffic-${detail.id}-request.txt`}
                      className="max-h-52"
                    />
                  </div>
                )}
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-ok">
                  <Code className="size-3.5" /> HTTP 响应 (Response) - {detail.status_code}
                </h4>
                <div>
                  <div className="text-xs font-medium text-ink-2">响应头 (Headers):</div>
                  <pre className={preCls}>{detail.response_headers ? JSON.stringify(detail.response_headers, null, 2) : "无"}</pre>
                </div>
                <div className="mt-2">
                  <div className="mb-1 flex items-center gap-2 text-xs">
                    <span className="font-medium text-ink-2">响应体 (Body):</span>
                    <span className="text-ink-3">{detail.response_size} 字节 | SHA256: {detail.response_sha256?.slice(0, 12)}...</span>
                  </div>
                  <TruncatedBodyBlock
                    content={detail.response_body || "无响应体"}
                    filename={`traffic-${detail.id}-response.txt`}
                    className="max-h-80"
                  />
                </div>
              </div>
            </Tabs.Content>
            <Tabs.Content value="raw" className="pt-4">
              <div className="mb-2 text-xs font-medium text-ink-2">Raw Request:</div>
              <TruncatedBodyBlock
                content={detail.raw_request}
                filename={`traffic-${detail.id}-raw-request.http`}
                className="max-h-64"
              />
              <div className="mb-2 mt-4 text-xs font-medium text-ink-2">Raw Response:</div>
              <TruncatedBodyBlock
                content={detail.raw_response}
                filename={`traffic-${detail.id}-raw-response.http`}
                className="max-h-80"
              />
            </Tabs.Content>
          </Tabs.Root>
        ) : (
          <div className="py-12 text-center text-sm text-ink-3">未找到流量报文</div>
        )}
      </Drawer>
    </div>
  );
}

function fmtBytes(n: number): string {
  if (!n) return "0 B";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${u[i]}`;
}

const TCP_PAGE_SIZE = 50;

function TcpConnectionsView({ taskId }: { taskId: number }) {
  const [queryInput, setQueryInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [page, setPage] = useState(1);

  const tcpQuery = useQuery({
    queryKey: ["task-traffic-tcp", taskId, appliedQuery, page],
    queryFn: ({ signal }) =>
      fetchTaskTcpConnections(
        taskId,
        { query: appliedQuery || undefined, page, page_size: TCP_PAGE_SIZE },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  const items = tcpQuery.data?.items ?? [];
  const total = tcpQuery.data?.total ?? 0;

  return (
    <div className="py-4">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" />
          <input
            className="h-8.5 w-64 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-8 pr-2.5 text-[13px] text-[var(--text-1)] outline-none transition placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
            placeholder="搜索目的主机..."
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setAppliedQuery(queryInput.trim());
                setPage(1);
              }
            }}
            aria-label="搜索 TCP 连接"
          />
        </div>
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            setAppliedQuery(queryInput.trim());
            setPage(1);
          }}
        >
          <Search className="size-3.5" />
          查询
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void tcpQuery.refetch()}
          disabled={tcpQuery.isFetching}
        >
          <RefreshCw className={tcpQuery.isFetching ? "size-3.5 animate-spin" : "size-3.5"} />
          刷新
        </Button>
        <span className="ml-auto text-[13px] text-ink-3">
          TCP 连接共 {total} 条（流量代理记录的内外网连接）
        </span>
      </div>

      {tcpQuery.isError && !tcpQuery.data ? (
        <ErrorState
          message={apiErrorMessage(tcpQuery.error, "加载 TCP 连接失败")}
          onRetry={() => void tcpQuery.refetch()}
        />
      ) : (
        <Table
          footer={
            total > TCP_PAGE_SIZE ? (
              <Pager page={page} pageSize={TCP_PAGE_SIZE} total={total} onPageChange={setPage} />
            ) : undefined
          }
        >
          <THead>
            <TR>
              <TH className="w-16">ID</TH>
              <TH>目的 host:port</TH>
              <TH className="w-16">TLS</TH>
              <TH className="w-24">上行</TH>
              <TH className="w-24">下行</TH>
              <TH className="w-20">时延</TH>
              <TH className="w-24">结束</TH>
              <TH className="w-40">开始时间</TH>
            </TR>
          </THead>
          <TBody className={tcpQuery.isPlaceholderData ? "opacity-60 transition-opacity" : undefined}>
            {items.length === 0 ? (
              <TR>
                <TD colSpan={8} className="py-8 text-center text-ink-3">
                  {tcpQuery.isPending ? "加载中…" : "暂无 TCP 连接记录"}
                </TD>
              </TR>
            ) : (
              items.map((c) => (
                <TR key={c.id}>
                  <TD className="text-ink-3">{c.id}</TD>
                  <TD className="font-mono text-ink">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{c.dst_host}:{c.dst_port}</span>
                      {c.route_session_id != null && <RouteEntityLink id={c.route_session_id} />}
                      {c.action_id != null && <ActionEntityLink id={c.action_id} />}
                    </div>
                  </TD>
                  <TD>{c.is_tls ? <span className="rounded bg-amber-500/10 text-amber-600 px-1.5 py-0.5 text-[11px]">TLS</span> : <span className="text-ink-3">—</span>}</TD>
                  <TD className="font-mono text-ink-2">{fmtBytes(c.bytes_up)}</TD>
                  <TD className="font-mono text-ink-2">{fmtBytes(c.bytes_down)}</TD>
                  <TD className="text-ink-2">{c.duration_ms} ms</TD>
                  <TD className="text-ink-3 text-[12px]">{c.close_reason ?? "—"}</TD>
                  <TD className="text-ink-3 text-[12px]">{fmtTime(c.started_at)}</TD>
                </TR>
              ))
            )}
          </TBody>
        </Table>
      )}
    </div>
  );
}

export default function TrafficTab({
  taskId,
  activeTab,
  onTabChange,
}: {
  taskId: number;
  activeTab?: "http" | "tcp";
  onTabChange?: (next: "http" | "tcp") => void;
}) {
  return (
    <Tabs.Root
      value={activeTab}
      defaultValue={activeTab ? undefined : "http"}
      onValueChange={(v) => onTabChange?.(v as "http" | "tcp")}
      className="pt-2"
    >
      <Tabs.List className="execution-sub-tabs">
        <Tabs.Trigger value="http">HTTP 报文</Tabs.Trigger>
        <Tabs.Trigger value="tcp">TCP 连接</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="http"><HttpTrafficView taskId={taskId} /></Tabs.Content>
      <Tabs.Content value="tcp"><TcpConnectionsView taskId={taskId} /></Tabs.Content>
    </Tabs.Root>
  );
}
