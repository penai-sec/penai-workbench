import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import api from "../../api/client";
import MobileImWorkspace from "./MobileImWorkspace";
vi.mock("../../api/client", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));
const workspace = {
  bot_name: "微信机器人",
  enabled: true,
  conversation_id: 3,
  current: { id: 3, title: "当前工作", project_id: 1, status: "ACTIVE" },
  projects: [
    { id: 1, name: "项目甲" },
    { id: 2, name: "项目乙" },
  ],
  total: 2,
  page: 1,
  page_size: 20,
  conversations: [
    { id: 3, title: "当前工作", project_id: 1, status: "ACTIVE" },
    { id: 4, title: "另一项工作", project_id: 1, status: "ACTIVE" },
  ],
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.get).mockResolvedValue({ data: workspace });
  vi.mocked(api.post).mockResolvedValue({ data: { conversation_id: 4 } });
});
function mount(onApprovals = vi.fn()) {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MobileImWorkspace identityId={8} onApprovals={onApprovals} />
    </QueryClientProvider>,
  );
}
it("打开链接只读取会话，点击选项后才发送切换请求", async () => {
  mount();
  expect(await screen.findByText("另一项工作")).toBeVisible();
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getAllByRole("button", { name: "继续对话" })[1]);
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith("/api/im/identities/8/conversation", {
      conversation_id: 4,
      restore: false,
    }),
  );
  expect(await screen.findByRole("status")).toHaveTextContent("回到 IM");
  expect(screen.queryByText(/回复 [A-F0-9]{24}/)).not.toBeInTheDocument();
});
it("明确选择新项目，不改写旧会话", async () => {
  mount();
  await screen.findByText("另一项工作");
  fireEvent.change(screen.getByLabelText("新对话项目"), {
    target: { value: "2" },
  });
  fireEvent.click(screen.getByRole("button", { name: "开始新对话" }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith("/api/im/identities/8/conversation", {
      conversation_id: null,
      project_id: 2,
    }),
  );
});
it("按聊天内容搜索、只读预览后才允许切换", async () => {
  vi.mocked(api.get).mockImplementation(async (url) => ({
    data: String(url).endsWith("/messages")
      ? {
          title: "另一项工作",
          before: null,
          items: [
            {
              id: 50,
              role: "assistant",
              content: "历史验证结论",
              created_at: "2026-10-30T08:00:00",
            },
          ],
        }
      : workspace,
  }));
  mount();
  await screen.findByText("另一项工作");
  fireEvent.change(screen.getByLabelText("搜索历史对话"), {
    target: { value: "验证" },
  });
  fireEvent.click(screen.getByRole("button", { name: "查询历史对话" }));
  await waitFor(() =>
    expect(api.get).toHaveBeenCalledWith("/api/im/identities/8/workspace", {
      params: { q: "验证", page: 1, page_size: 20, include_archived: false },
    }),
  );
  fireEvent.click(
    (await screen.findAllByRole("button", { name: "查看记录" }))[1],
  );
  expect(await screen.findByText("历史验证结论")).toBeVisible();
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "在 IM 继续此对话" }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith("/api/im/identities/8/conversation", {
      conversation_id: 4,
      restore: false,
    }),
  );
});
it("审批入口打开待办，不直接批准", async () => {
  const open = vi.fn();
  mount(open);
  fireEvent.click(await screen.findByRole("button", { name: "查看待我审批" }));
  expect(open).toHaveBeenCalledOnce();
  expect(api.post).not.toHaveBeenCalled();
});
