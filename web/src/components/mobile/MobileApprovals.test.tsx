import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import MobileApprovals from "./MobileApprovals";
import { imMobileApi } from "../../api/imMobile";
vi.mock("../../api/imMobile", () => ({
  imMobileApi: { requests: vi.fn(), request: vi.fn(), decide: vi.fn() },
}));
vi.mock("../../api/operationApprovals", () => ({
  approvalsApi: { list: vi.fn(), detail: vi.fn(), decide: vi.fn() },
  approvalStatuses: {
    PENDING: { label: "待审批" },
    APPROVED: { label: "已批准" },
  },
}));
const request = {
  id: 8,
  kind: "PROJECT",
  title: "项目申请",
  reason: "业务测试",
  payload: {
    targets: ["https://scope.example.test"],
    business_owner: "业务方",
  },
  requester_id: 9,
  project_id: null,
  status: "PENDING",
  can_decide: true,
  version: "original-version",
  decision_reason: null,
  created_at: "2026-10-29T00:00:00",
};
function mount() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MobileApprovals initialId={8} initialKind="project" />
    </QueryClientProvider>,
  );
}
describe("手机项目审批", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(imMobileApi.requests).mockResolvedValue([request]);
    vi.mocked(imMobileApi.request).mockResolvedValue(request);
    vi.mocked(imMobileApi.decide).mockResolvedValue({
      ...request,
      status: "APPROVED",
      can_decide: false,
    });
  });
  it("核对授权目标并提交实名理由与所见版本，确认前不执行", async () => {
    mount();
    expect(await screen.findByLabelText("核定授权目标")).toHaveValue(
      "https://scope.example.test",
    );
    expect(screen.getByRole("button", { name: "批准" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("审批理由"), {
      target: { value: "业务授权已确认" },
    });
    fireEvent.click(screen.getByRole("button", { name: "批准" }));
    expect(imMobileApi.decide).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "确认批准" }));
    await waitFor(() =>
      expect(imMobileApi.decide).toHaveBeenCalledWith(
        8,
        expect.objectContaining({
          version: "original-version",
          approve: true,
          reason: "业务授权已确认",
          business_owner: "业务方",
          approved_targets: ["https://scope.example.test"],
        }),
      ),
    );
  });
  it("没有审批权限时不显示操作按钮", async () => {
    vi.mocked(imMobileApi.request).mockResolvedValue({
      ...request,
      can_decide: false,
    });
    mount();
    expect(
      await screen.findByText(/当前账号没有此项审批权限/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "批准" }),
    ).not.toBeInTheDocument();
  });
  it("申请未填写业务负责人与有效期时默认带入申请人和申请时间后6个月", async () => {
    const legacyRequest = {
      ...request,
      requester_username: "alice",
      created_at: "2026-12-03T07:02:00+00:00",
      payload: { targets: ["https://scope.example.test"] },
    };
    vi.mocked(imMobileApi.requests).mockResolvedValue([legacyRequest]);
    vi.mocked(imMobileApi.request).mockResolvedValue(legacyRequest);
    mount();
    expect(await screen.findByLabelText("业务负责人")).toHaveValue("alice");
    expect(screen.getByText(/申请人：alice/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("审批理由"), {
      target: { value: "同意默认由申请人负责" },
    });
    fireEvent.click(screen.getByRole("button", { name: "批准" }));
    fireEvent.click(screen.getByRole("button", { name: "确认批准" }));
    await waitFor(() =>
      expect(imMobileApi.decide).toHaveBeenCalledWith(
        8,
        expect.objectContaining({
          approve: true,
          business_owner: "alice",
          starts_at: "2026-12-03T07:02:00.000Z",
          ends_at: "2027-06-03T07:02:00.000Z",
        }),
      ),
    );
  });
});
