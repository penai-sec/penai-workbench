import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import api from "../api/client";
import HostInventoryPanel from "./HostInventoryPanel";

vi.mock("../api/client", () => ({ default: { get: vi.fn() } }));
const clients: QueryClient[] = [];
afterEach(() => { clients.forEach((client) => client.clear()); clients.length = 0; vi.clearAllMocks(); });
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); clients.push(client);
  render(<QueryClientProvider client={client}><HostInventoryPanel projectId={1} actorId={7} workbench /></QueryClientProvider>);
}

it("summarizes hosts in rows and expands only the selected host with its complete details", async () => {
  const url = "https://entry.example.test:9443/execute";
  vi.mocked(api.get).mockResolvedValueOnce({ data: { verified_hosts: 2, address_records: 3,
    hosts: [
      { id: "host-a", hostname: "application", platform: "linux", roles: ["PIVOT"], privilege: "root",
        interfaces: [
          { name: "lo", address: "127.0.0.1", prefix_length: 8 },
          { name: "eth0", address: "10.41.1.7", prefix_length: 20 },
          { name: "eth1", address: "10.52.2.9", prefix_length: 23 },
        ],
        services: [{ port: 9443, transport_protocol: "tcp", application_protocol: "https", product: "nginx" }],
        access_endpoints: [{ service_id: 3, url }] },
      { id: "host-b", hostname: "worker", platform: "linux", interfaces: [], access_endpoints: [] },
    ] } });
  mount();

  const first = await screen.findByRole("button", { name: "展开 application 详情" });
  expect(screen.getByRole("table", { name: "已验证主机 2" })).toBeVisible();
  expect(screen.getByText("地址记录 3")).toBeVisible();
  expect(screen.getByText("10.41.1.7/20")).toBeVisible();
  expect(screen.getByText("+1")).toBeVisible();
  expect(screen.getByText("1 / 1")).toBeInTheDocument();
  expect(screen.queryByText("10.52.2.9/23")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: url })).not.toBeInTheDocument();
  expect(first).toHaveAttribute("aria-expanded", "false");

  fireEvent.click(first);
  expect(first).toHaveAttribute("aria-expanded", "true");
  const details = within(screen.getByRole("region", { name: "application详情" }));
  expect(details.getByText("10.52.2.9/23")).toBeVisible();
  expect(details.getByText("127.0.0.1/8")).toBeVisible();
  expect(details.getByText("9443/tcp")).toBeVisible();
  expect(details.getByRole("link", { name: url })).toHaveAttribute("href", url);

  fireEvent.click(screen.getByRole("button", { name: "展开 worker 详情" }));
  expect(screen.queryByRole("region", { name: "application详情" })).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: "worker详情" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "收起 worker 详情" }));
  expect(screen.queryByRole("region", { name: "worker详情" })).not.toBeInTheDocument();
  expect(api.get).toHaveBeenCalledWith("/api/copilot/projects/1/hosts");
});

it("does not represent a failed identity read as zero verified hosts", async () => {
  vi.mocked(api.get).mockRejectedValueOnce(new Error("身份接口不可用"));
  mount();
  expect(await screen.findByRole("alert")).toHaveTextContent("身份接口不可用");
  expect(screen.queryByText("已验证主机 0")).not.toBeInTheDocument();
});
