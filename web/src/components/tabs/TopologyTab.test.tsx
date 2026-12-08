import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import api from "../../api/client";
import { ConfirmProvider } from "../../ui";
import TopologyTab from "./TopologyTab";

vi.mock("../../api/client", () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const origOffsetW = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
const origOffsetH = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, value: 1200 });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, value: 800 });
});

afterAll(() => {
  if (origOffsetW) Object.defineProperty(HTMLElement.prototype, "offsetWidth", origOffsetW);
  if (origOffsetH) Object.defineProperty(HTMLElement.prototype, "offsetHeight", origOffsetH);
});

afterEach(cleanup);

function renderTab() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ConfirmProvider>
        <TopologyTab taskId={42} />
      </ConfirmProvider>
    </QueryClientProvider>,
  );
}

it("shows reverse transport through the stored relays toward PenAI in cascade tree", async () => {
  const route = {
    id: 21,
    route_type: "CAPABILITY_REVERSE_SOCKS5",
    provider: "CAPABILITY_PIVOT",
    status: "CLOSED",
    jump_host: "出网主机",
    relay_chain: [
      { capability_id: 8, host: "10.2.0.4", display_value: "远端中继" },
      { capability_id: 7, host: "10.1.0.4", display_value: "控制端中继" },
    ],
    target_node_ids: [1],
    reachable_targets: ["10.3.0.0/24"],
  };
  vi.mocked(api.get).mockResolvedValueOnce({
    data: { nodes: [{ id: 1, display_value: "已观测服务" }], tunnels: [route] },
  });
  renderTab();
  expect(
    await screen.findByText("1 个跳板路径 · 1 条传输级联 · 0 条跨段穿透部署 · 0/1 条活动会话"),
  ).toBeInTheDocument();
  expect(screen.getByText("控制端中继")).toBeInTheDocument();
  expect(screen.getByText("远端中继")).toBeInTheDocument();
  const egressBtn = screen.getByText("第 3 跳").closest("button")!;
  expect(within(egressBtn).getByText("出网主机")).toBeInTheDocument();
  expect(within(egressBtn).getByText(/已观测服务/)).toBeInTheDocument();
  expect(within(egressBtn).getByText("10.3.0.0/24")).toBeInTheDocument();
  expect(screen.getByText("回连方向 出网主机 → 远端中继 → 控制端中继 → PenAI")).toBeInTheDocument();
});

it("separates the client deployment route from the reverse transport and observed targets", async () => {
  const route = { route_type: "CAPABILITY_REVERSE_SOCKS5", provider: "CAPABILITY_PIVOT", status: "CLOSED" };
  vi.mocked(api.get).mockResolvedValueOnce({
    data: {
      nodes: [],
      tunnels: [
        { ...route, id: 11, jump_host: "已知跳板" },
        {
          ...route,
          id: 12,
          jump_host: "内网出口",
          proxy: "127.0.0.1:1080",
          bootstrap_via: [{ route_session_id: 11, action_id: 41 }],
        },
      ],
    },
  });
  renderTab();
  expect(
    await screen.findByText("2 个跳板路径 · 0 条传输级联 · 1 条跨段穿透部署 · 0/2 条活动会话"),
  ).toBeInTheDocument();
  expect(screen.getByText("第 1 跳")).toBeInTheDocument();
  expect(screen.getByText("第 2 跳")).toBeInTheDocument();
  fireEvent.click(screen.getByText("内网出口").closest("button")!);
  expect(screen.getByText("回连方向 内网出口 → PenAI")).toBeInTheDocument();
  expect(screen.getByText("经 已知跳板 的会话 #11 部署 · 动作 #41")).toBeInTheDocument();
  expect(screen.getByText("本地代理监听")).toHaveTextContent("127.0.0.1:1080");
});

it("has an empty state when a task has no tunnel sessions", async () => {
  vi.mocked(api.get).mockResolvedValueOnce({ data: { nodes: [], tunnels: [] } });
  renderTab();
  expect(await screen.findByText("暂无隧道会话")).toBeInTheDocument();
  expect(screen.queryByText("本地代理入口")).not.toBeInTheDocument();
});

it("displays verification state, weighted shortest path, and invokes verify/close endpoints", async () => {
  const route = {
    id: 33,
    route_type: "SSH_DYNAMIC_SOCKS5",
    provider: "OPENSSH_DYNAMIC",
    status: "ACTIVE",
    verification_state: "VERIFIED",
    parent_route_id: 11,
    jump_host: "10.10.0.5",
    reachable_targets: ["10.20.0.0/24"],
    selector_verification: { "10.20.0.0/24": { state: "VERIFIED" } },
  };
  vi.mocked(api.get).mockResolvedValue({
    data: {
      nodes: [{ id: 1, display_value: "10.10.0.5", asset_type: "IP", status: "ACTIVE", is_managed: true }],
      edges: [],
      labels: {},
      tunnels: [route],
      weighted_shortest_path: {
        status: "REACHABLE",
        target_labels: ["10.30.0.99"],
        total_cost: 4.5,
        reachable: true,
        steps: [
          { kind: "ACTIVE_ROUTE", from_label: "10.10.0.5", to_label: "10.20.0.0/24", weight: 1.5 },
          { kind: "UNCOMPROMISED_LATERAL", from_label: "10.20.0.0/24", to_label: "10.30.0.99", weight: 3.0 },
        ],
        blockers: [],
      },
    },
  });
  vi.mocked(api.post).mockResolvedValue({ data: { verification_state: "VERIFIED" } });
  renderTab();
  expect((await screen.findAllByText("校验: 已验证可用")).length).toBeGreaterThanOrEqual(1);
  expect(screen.getByText("#11")).toBeInTheDocument();
  expect(screen.getByText("加权最短路径规划 → 10.30.0.99")).toBeInTheDocument();
  expect(screen.getByText("可达 · 综合代价 4.5")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "立即探测" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/tasks/42/routes/33/verify"));

  fireEvent.click(screen.getByRole("button", { name: "关闭隧道" }));
  const confirmDialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(confirmDialog).getByRole("button", { name: "关闭隧道" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/tasks/42/routes/33/close"));
});
