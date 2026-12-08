import { ConfirmProvider } from "../ui";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReportScreenshot } from "../api/types";
import EvidenceGallery from "./EvidenceGallery";

vi.mock("./ReportEvidenceImage", () => ({
  default: ({ screenshot }: { screenshot: ReportScreenshot }) => (
    <img alt={screenshot.caption} />
  ),
}));

const page = (pageIndex: number): ReportScreenshot => ({
  id: `page-${pageIndex}`,
  filename: `page-${pageIndex}.png`,
  mime_type: "image/png",
  sha256: `${pageIndex}`.padStart(64, "0"),
  caption: `已存响应卡片（第 ${pageIndex}/24 页）`,
  capture_type: "HTTP_RESPONSE_RENDER",
  identity_context: "authenticated-request",
  source_action_id: 44,
  page_url: "https://target.local/api/config",
  page_index: pageIndex,
  page_count: 24,
  related_finding_ids: [7],
});

describe("EvidenceGallery", () => {
  afterEach(cleanup);

  it("presents a paginated response as one navigable evidence card", () => {
    const browserScreenshot: ReportScreenshot = {
      ...page(1),
      id: "browser-shot",
      capture_type: "LIVE_BROWSER_SCREENSHOT",
      source_action_id: 45,
      page_index: null,
      page_count: null,
      caption: "管理员会话结果",
    };
    const screenshots = [page(1), page(2), page(3), browserScreenshot];
    const { container } = render(
      <ConfirmProvider><EvidenceGallery taskId={1} screenshots={screenshots} /></ConfirmProvider>,
    );

    expect(container.querySelectorAll(".evidence-figure")).toHaveLength(2);
    expect(screen.getByText("第 1/24 页 · 已归档 3 页")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "下一页截图" }));
    expect(screen.getByText("第 2/24 页 · 已归档 3 页")).toBeInTheDocument();
    expect(screen.getByAltText("已存响应卡片（第 2/24 页）")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "跳转到证据页" }), { target: { value: "2" } });
    expect(screen.getByAltText("已存响应卡片（第 3/24 页）")).toBeInTheDocument();
  });
  it("shows a terminal window capture directly with its source action", () => {
    const shot: ReportScreenshot = {
      ...page(1), id: "terminal-shot", capture_type: "LIVE_TERMINAL_SCREENSHOT",
      caption: "终端现场截图", page_url: null, page_index: null, page_count: null,
    };
    render(<EvidenceGallery taskId={1} screenshots={[shot]} />);
    expect(screen.getByAltText("终端现场截图")).toBeVisible();
    expect(screen.getAllByText("终端现场").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("#44")).toBeVisible();
  });
  it("keeps receipt illustrations optional and hides URL credentials and payload queries", () => {
    const illustration: ReportScreenshot = {...page(1), id:"receipt", capture_type:"ACTION_RECEIPT_RENDER", caption:"optional receipt",page_count:1,page_url:"https://user:password@target.local/api/config?secret=value"};
    render(<EvidenceGallery taskId={1} screenshots={[illustration]} />);
    expect(screen.queryByAltText("optional receipt")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:/查看回执排版图/}));
    expect(screen.getByAltText("optional receipt")).toBeInTheDocument();
    expect(screen.queryByText(/secret=value/)).not.toBeInTheDocument();
    expect(screen.queryByText(/user:password/)).not.toBeInTheDocument();
  });
  it('uses the saved human-readable description without redundant raw disclosures', () => {
    const shot:ReportScreenshot={...page(1),page_count:1,page_title:'https://target.local/api/config?payload=original',
      presentation:{title:'响应中出现应用配置内容',summary:'当前材料保留了接口返回的应用配置，具体影响以关联案例为准。',basis:'OBSERVATION'}};
    const {container}=render(<EvidenceGallery taskId={1} screenshots={[shot]}/>);
    expect(container.querySelector('figcaption > strong')?.textContent).toContain('响应中出现应用配置内容');
    expect(container.querySelector('figcaption > strong')?.textContent).not.toContain('http');
    expect(screen.getByText('当前材料保留了接口返回的应用配置，具体影响以关联案例为准。')).toBeVisible();
    expect(screen.queryByText('原始图片说明')).toBeNull();
  });

});
