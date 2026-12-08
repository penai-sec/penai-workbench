import { Fragment, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ExternalLink, ShieldAlert } from "lucide-react";
import api from "../api/client";
import { apiErrorMessage, toApiProblem } from "../api/errors";
import { useAuth } from "../hooks/useAuth";
import { Table, TBody, TD, TH, THead, TR } from "../ui";
import { cn } from "../ui/cn";

export interface HostInterfaceItem {
  name: string;
  address: string;
  prefix_length: number;
  network?: string;
  asset_id?: number | null;
}

export interface HostServiceItem {
  port: number;
  transport_protocol: string;
  application_protocol: string;
  product?: string;
  version?: string;
}

export interface HostAccessEndpointItem {
  service_id: number;
  asset_id?: number;
  url: string;
  port?: number;
  transport_protocol?: string;
}

export interface HostItem {
  id: string;
  hostname: string;
  platform: string;
  roles?: string[];
  privilege?: string;
  services?: HostServiceItem[];
  interfaces: HostInterfaceItem[];
  access_endpoints: HostAccessEndpointItem[];
}

export interface HostInventory {
  verified_hosts: number;
  address_records: number;
  hosts: HostItem[];
}

const ROLE_LABELS: Record<string, string> = {
  ENTRY: "入口",
  PIVOT: "中继",
  MULTI_HOMED: "多网段接口",
  TARGET: "目标",
  HOST: "主机",
};

function interfaceAddress(item: HostInterfaceItem) {
  return `${item.address}/${item.prefix_length}`;
}

function HostDetails({ host, id }: { host: HostItem; id: string }) {
  return (
    <section id={id} aria-label={`${host.hostname}详情`} className="space-y-3 text-xs text-ink-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-3">
        <span>主机 ID <code className="break-all text-ink-2">{host.id}</code></span>
        {host.platform && <span className="@xl:hidden">系统 <code>{host.platform}</code></span>}
        {host.roles?.length ? (
          <span className="@3xl:hidden">角色 {host.roles.map((role) => ROLE_LABELS[role] ?? role).join(" · ")}</span>
        ) : null}
        {host.privilege && <span className="@3xl:hidden">权限 <code>{host.privilege}</code></span>}
      </div>
      <div className="grid gap-x-5 gap-y-3 @xl:grid-cols-2 @3xl:grid-cols-[1fr_1fr_1.4fr]">
        <div className="min-w-0">
          <h4 className="mb-1.5 font-medium text-ink">网络接口</h4>
          {host.interfaces.length ? (
            <ul className="space-y-1 font-mono">
              {host.interfaces.map((item) => (
                <li key={`${item.name}:${item.address}`} className="flex flex-wrap gap-x-3">
                  <span className="text-ink-3">{item.name}</span>
                  <span className="break-all">{interfaceAddress(item)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-ink-3">暂无接口记录</p>}
        </div>
        <div className="min-w-0">
          <h4 className="mb-1.5 font-medium text-ink">实测服务</h4>
          {host.services?.length ? (
            <ul className="space-y-1">
              {host.services.map((service, index) => (
                <li key={`${service.port}/${service.transport_protocol}:${index}`} className="flex flex-wrap gap-x-2">
                  <code>{service.port}/{service.transport_protocol}</code>
                  {service.application_protocol && <span>{service.application_protocol}</span>}
                  {(service.product || service.version) && <span className="text-ink-3">{[service.product, service.version].filter(Boolean).join(" ")}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="text-ink-3">暂无服务记录</p>}
        </div>
        <div className="min-w-0 @xl:col-span-2 @3xl:col-span-1">
          <h4 className="mb-1.5 font-medium text-ink">验证服务入口</h4>
          {host.access_endpoints.length ? (
            <ul className="space-y-1">
              {host.access_endpoints.map((endpoint) => (
                <li key={`${endpoint.service_id}:${endpoint.url}`}>
                  <a href={endpoint.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-start gap-1.5 text-accent hover:underline">
                    <span className="break-all font-mono">{endpoint.url}</span>
                    <ExternalLink className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          ) : <p className="text-ink-3">暂无入口记录</p>}
        </div>
      </div>
    </section>
  );
}

function HostInventoryTable({ hosts, labelledBy }: { hosts: HostItem[]; labelledBy: string }) {
  const [expandedHost, setExpandedHost] = useState<string>();
  const detailsPrefix = useId();

  return (
    <Table aria-labelledby={labelledBy} className="rounded-none border-0 border-t shadow-none" tableClassName="table-fixed text-xs">
      <THead>
        <TR>
          <TH scope="col" className="w-[44%] @lg:w-[38%] @3xl:w-[25%]">主机</TH>
          {/* Narrow layouts reserve zero-width columns so the detail cell can span the same tracks. */}
          <TH scope="col" className="invisible w-0 truncate p-0 @3xl:visible @3xl:w-[18%] @3xl:px-3.5 @3xl:py-2">角色</TH>
          <TH scope="col" className="invisible w-0 truncate p-0 @3xl:visible @3xl:w-[14%] @3xl:px-3.5 @3xl:py-2">权限</TH>
          <TH scope="col">接口地址</TH>
          <TH scope="col" className="invisible w-0 truncate p-0 text-right @lg:visible @lg:w-[6.5rem] @lg:px-3.5 @lg:py-2">服务 / 入口</TH>
        </TR>
      </THead>
      <TBody>
        {hosts.map((host) => {
          const addresses = host.interfaces.filter(({ address }) => address !== "127.0.0.1" && address !== "::1");
          const address = addresses[0] ? interfaceAddress(addresses[0]) : "—";
          const moreAddresses = addresses.length - 1;
          const roles = host.roles?.map((role) => ROLE_LABELS[role] ?? role).join(" · ");
          const expanded = expandedHost === host.id;
          const detailsId = `${detailsPrefix}-${host.id}`;
          return (
            <Fragment key={host.id}>
              <TR className={cn(expanded && "bg-hover")}>
                <TD className="p-0">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={expanded ? detailsId : undefined}
                    aria-label={`${expanded ? "收起" : "展开"} ${host.hostname} 详情`}
                    onClick={() => setExpandedHost(expanded ? undefined : host.id)}
                    className="flex min-h-9 w-full cursor-pointer items-center gap-1.5 px-3.5 py-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                  >
                    <ChevronRight aria-hidden="true" className={cn("size-3.5 shrink-0 text-ink-3 transition-transform motion-reduce:transition-none", expanded && "rotate-90 text-accent")} />
                    <span className="min-w-0 truncate font-medium" title={host.hostname}>{host.hostname}</span>
                    {host.platform && <span className="hidden max-w-[40%] shrink-0 truncate font-mono text-[11px] text-ink-3 @xl:inline" title={host.platform}>{host.platform}</span>}
                  </button>
                </TD>
                <TD className="invisible truncate p-0 text-ink-2 @3xl:visible @3xl:px-3.5 @3xl:py-1.5" title={roles}>{roles || "—"}</TD>
                <TD className={cn("invisible truncate p-0 font-mono @3xl:visible @3xl:px-3.5 @3xl:py-1.5", host.privilege === "root" ? "font-semibold text-danger" : "text-ink-2")} title={host.privilege}>{host.privilege || "—"}</TD>
                <TD className="py-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="min-w-0 truncate font-mono text-ink-2" title={address}>{address}</span>
                    {moreAddresses > 0 && <>
                      <span className="shrink-0 text-[11px] text-ink-3" aria-hidden="true">+{moreAddresses}</span>
                      <span className="sr-only">另有 {moreAddresses} 个接口地址</span>
                    </>}
                  </div>
                </TD>
                <TD className="invisible truncate p-0 text-right text-ink-2 tabular-nums @lg:visible @lg:px-3.5 @lg:py-1.5">
                  {host.services?.length ?? 0} / {host.access_endpoints.length}
                </TD>
              </TR>
              {expanded && (
                <TR>
                  <TD colSpan={5} className="bg-canvas/60 px-3.5 py-3 whitespace-normal">
                    <HostDetails host={host} id={detailsId} />
                  </TD>
                </TR>
              )}
            </Fragment>
          );
        })}
      </TBody>
    </Table>
  );
}

export default function HostInventoryPanel({
  projectId,
  actorId,
  workbench = false,
}: {
  projectId: number;
  actorId?: number;
  workbench?: boolean;
}) {
  const actor = useAuth()?.user?.id ?? actorId;
  const headingId = useId();
  const query = useQuery({
    queryKey: ["host-identity", actor, projectId, workbench],
    queryFn: async () =>
      (
        await api.get<HostInventory>(
          `${workbench ? "/api/copilot" : "/api"}/projects/${projectId}/hosts`
        )
      ).data,
    refetchInterval: 15000,
  });
  const data = [401, 403, 404].includes(toApiProblem(query.error).status ?? 0)
    ? undefined
    : query.data;

  return (
    <section aria-labelledby={headingId} className="@container min-w-0 overflow-hidden rounded-md border border-line bg-surface">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-2">
        <h3 id={headingId} className="text-sm font-semibold text-ink">已验证主机 {data?.verified_hosts ?? "—"}</h3>
        {data && <span className="text-xs text-ink-3">地址记录 {data.address_records}</span>}
      </div>
      {query.error && (
        <div role="alert" className="flex items-center gap-2 border-t border-line px-3.5 py-2 text-xs text-danger">
          <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{apiErrorMessage(query.error, "主机身份读取失败")}</span>
        </div>
      )}
      {query.isPending && <p role="status" className="border-t border-line px-3.5 py-2 text-xs text-ink-3">正在读取主机…</p>}
      {data?.verified_hosts === 0 && (
        <p className="border-t border-line px-3.5 py-2 text-xs text-ink-3">暂无已验证主机</p>
      )}
      {data?.hosts.length ? (
        <HostInventoryTable key={`${actor}:${projectId}:${workbench}`} hosts={data.hosts} labelledBy={headingId} />
      ) : null}
    </section>
  );
}
