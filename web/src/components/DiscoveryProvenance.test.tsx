import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import DiscoveryProvenance from "./DiscoveryProvenance";

it("links first discovery and latest observation with the project comparison state", () => {
  render(<MemoryRouter><DiscoveryProvenance value={{
    discovered_by: { task_id: 12, task_name: "初次采集" },
    last_discovered_by: { task_id: 27, task_name: "复查" },
    discovery_state: "CHANGED",
  }} /></MemoryRouter>);
  expect(screen.getByRole("link", { name: "首次发现 #12 · 初次采集" })).toHaveAttribute("href", "/tasks/12");
  expect(screen.getByRole("link", { name: "最近观测 #27 · 复查" })).toHaveAttribute("href", "/tasks/27");
  expect(screen.getByText("有变化")).toBeVisible();
});

it("does not invent a discovery record or unchanged state for missing history", () => {
  render(<MemoryRouter><DiscoveryProvenance value={{}} /></MemoryRouter>);
  expect(screen.getByText("未关联发现记录")).toBeVisible();
  expect(screen.getByText("暂无对比")).toBeVisible();
  expect(screen.queryByRole("link")).toBeNull();
});


it("labels task bindings as associations rather than claiming an unrecorded discovery", () => {
  render(<MemoryRouter><DiscoveryProvenance value={{
    discovered_by: { task_id: 7, task_name: "历史执行", kind: "ASSOCIATION" },
  }} /></MemoryRouter>);
  expect(screen.getByRole("link", { name: "关联执行 #7 · 历史执行" })).toHaveAttribute("href", "/tasks/7");
  expect(screen.getByText("发现来源未记录")).toBeVisible();
  expect(screen.queryByText("新发现")).toBeNull();
});

it("renders manually registered credentials without inventing a task link", () => {
  render(<MemoryRouter><DiscoveryProvenance value={{
    discovered_by: { kind: "MANUAL" },
    last_discovered_by: { kind: "MANUAL" },
  }} /></MemoryRouter>);
  expect(screen.getByText("运营手工登记")).toBeVisible();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByText("暂无对比")).toBeVisible();
});
