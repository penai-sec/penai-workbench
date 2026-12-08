import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusPill, statusLabel } from "./StatusPill";

describe("StatusPill", () => {
  it("已知状态映射为中文文案", () => {
    render(<StatusPill status="RUNNING" />);
    expect(screen.getByText("运行中")).toBeInTheDocument();
  });

  it("未知状态原样展示", () => {
    render(<StatusPill status="SOME_NEW_STATE" />);
    expect(screen.getByText("SOME_NEW_STATE")).toBeInTheDocument();
  });

  it("statusLabel 返回映射文案,未知返回原值", () => {
    expect(statusLabel("DONE")).toBe("目标达成");
    expect(statusLabel("NOT_MAPPED")).toBe("NOT_MAPPED");
  });

  it("可显式覆盖 tone 与 label", () => {
    render(<StatusPill status="RUNNING" tone="fail" label="已中止" />);
    expect(screen.getByText("已中止")).toBeInTheDocument();
    expect(document.querySelector("span")?.className).toContain("text-danger");
  });
});
