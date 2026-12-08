import { ConfirmProvider } from "../../ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "../../api/client";
import ReportTab from "./ReportTab";
import VulnTab from "./VulnTab";

vi.mock("../../api/client", () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
  },
}));

describe("ReportTab and VulnTab interactions", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("ReportTab 直接展示完整报告详情，且不再存在'打开完整报告'跳转按钮", async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url.includes("/report")) {
        return Promise.resolve({
          data: {
            generated_at: "2026-09-16T10:00:00Z",
            document: {
              chapters: [
                { id: 'summary', title: '目标与结果', body: '本次任务目标结果：结构化 Objective 已由终局证据闭合。' },
                { id: 'finding-SEC-01', title: 'IndexController 反序列化 RCE', body: '通过 POP 链成功在靶机触发任意命令执行。' },
              ],
              title: "192.168.215.3 渗透测试 · 安全评估报告",
              executive_summary: "本次任务目标结果：结构化 Objective 已由终局证据闭合。",
              meta: {
                target: "http://192.168.215.3",
                goal: "验证目标主机命令执行路径",
                objective_state: "ACHIEVED",
              },
              severity_stats: { HIGH: 1 },
              vulnerabilities: [
                {
                  display_no: "SEC-01",
                  finding_id: 5,
                  title: "IndexController 反序列化 RCE",
                  type: "RCE",
                  severity: "HIGH",
                  location: "http://192.168.215.3/?payload=...",
                  proof_state: "IMPACT_PROVEN",
                  description: "通过 POP 链成功在靶机触发任意命令执行。",
                },
              ],
              attack_chain: {
                achieved: true,
                reproduction_steps: ["探测目标环境", "触发反序列化获得 Shell", "读取目标配置验证权限"],
              },
              screenshots: [],
            },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <MemoryRouter>
        <ConfirmProvider>
          <ReportTab taskId={1} hasReport />
        </ConfirmProvider>
      </MemoryRouter>,
    );

    // 验证报告全量内容直接呈现在 Tab 中
    await waitFor(() => {
      expect(screen.getByText("192.168.215.3 渗透测试 · 安全评估报告")).toBeInTheDocument();
    });

    // 验证章节与摘要直接可见
    expect(screen.getAllByText("目标验证").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/本次任务目标结果：结构化 Objective 已由终局证据闭合/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("IndexController 反序列化 RCE").length).toBeGreaterThanOrEqual(1);

    // 关键断言：不再存在“打开完整报告”的中间跳转按钮
    expect(screen.queryByText("打开完整报告")).toBeNull();
    // 依然支持报告导出与证据包下载
    expect(screen.getByRole("button", { name: /导出报告/ })).toBeInTheDocument();
  });

  const withQuery = (node: React.ReactElement) => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ConfirmProvider>{node}</ConfirmProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  it("VulnTab 默认展示全部发现，路径归属不覆盖证明状态", async () => {
    const proven = {id: 1, title: "已证明案例", type: "ACCESS_CONTROL", severity: "HIGH", proof_state: "IMPACT_PROVEN", confirmed: true, exploitability: "POTENTIAL", in_path: true};
    const pending = {id: 2, title: "路径上的待证案例", type: "ACCESS_CONTROL", severity: "HIGH", proof_state: "UNTESTED", confirmed: false, in_path: true};
    const unlinked = {id: 3, title: "未关联的已证明案例", type: "ACCESS_CONTROL", severity: "HIGH", proof_state: "IMPACT_PROVEN", confirmed: true, in_path: false};
    vi.mocked(api.get).mockResolvedValue({data: {in_path: [proven, pending], off_path: [unlinked], stats: {HIGH: 3}}});
    render(withQuery(<VulnTab taskId={1} />));
    await screen.findByText("未关联的已证明案例");
    expect(screen.getByRole("button", {name: "全部发现 (3)"})).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("安全影响已证明")).toHaveLength(2);
    expect(screen.getByText("未执行验证")).toBeInTheDocument();
    expect(screen.queryByText("疑似·未验证")).not.toBeInTheDocument();
    expect(screen.queryByText(/目标链闭环/)).not.toBeInTheDocument();
    expect(screen.queryByText(/旁路安全发现/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name: "已关联路径 (2)"}));
    expect(screen.queryByText("未关联的已证明案例")).not.toBeInTheDocument();
    expect(screen.getByText("未执行验证")).toBeInTheDocument();
  });

  it("VulnTab 失败显示重试，恢复后才显示漏洞统计", async () => {
    vi.mocked(api.get).mockRejectedValue(new Error("任务漏洞加载失败"));
    render(withQuery(<VulnTab taskId={1} />));
    await screen.findByRole("button", {name: "重试"});
    expect(screen.queryByText("暂无安全发现")).not.toBeInTheDocument();
    expect(screen.queryByText("CRITICAL")).not.toBeInTheDocument();
    vi.mocked(api.get).mockResolvedValue({data: {in_path: [], off_path: [], stats: {}}});
    fireEvent.click(screen.getByRole("button", {name: "重试"}));
    await screen.findByText("暂无安全发现");
    expect(screen.getByRole("button", {name: "全部发现 (0)"})).toBeInTheDocument();
  });

  it("VulnTab 点击漏洞标题原地弹出悬浮窗口展示详情，不触发页面跳转", async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url.includes("/vulnerabilities/5")) {
        return Promise.resolve({
          data: {
            id: 5,
            task_id: 1,
            title: "IndexController 反序列化 RCE",
            severity: "HIGH",
            type: "RCE",
            summary: "成功执行命令并在 response 中获取输出",
            proof_state: "IMPACT_PROVEN",
            discovery_steps: [],
            screenshots: [],
            presentation: {
              conclusion: "已确认存在可利用反序列化漏洞",
              impact: "攻击者可完全控制底层服务器",
            },
          },
        });
      }
      if (url.includes("/vulnerabilities")) {
        return Promise.resolve({
          data: {
            // VulnTab 按 in_path/off_path 双桶渲染（服务端分桶契约）。
            in_path: [
              {
                id: 5,
                title: "IndexController 反序列化 RCE",
                severity: "HIGH",
                type: "RCE",
                location: "http://192.168.215.3/?payload=...",
                proof_state: "IMPACT_PROVEN",
                summary: "成功执行命令并在 response 中获取输出",
                created_at: "2026-09-16T10:42:00Z",
              },
            ],
            off_path: [],
            unproven: [],
            stats: { HIGH: 1 },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(withQuery(<VulnTab taskId={1} />));

    // 等待表格渲染出漏洞项
    await waitFor(() => {
      expect(screen.getByText("IndexController 反序列化 RCE")).toBeInTheDocument();
    });

    // 点击漏洞标题
    const vulnLink = screen.getByText("IndexController 反序列化 RCE");
    fireEvent.click(vulnLink);

    // 验证弹出悬浮窗口（Modal 对话框），包含弹窗标题与详情内容
    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.getByText("漏洞详情 · #5")).toBeInTheDocument();
    });

    // 验证弹窗内展示了漏洞结论与影响
    await waitFor(() => {
      expect(screen.getByText("已确认存在可利用反序列化漏洞")).toBeInTheDocument();
      expect(screen.getByText("攻击者可完全控制底层服务器")).toBeInTheDocument();
    });
  });
});
