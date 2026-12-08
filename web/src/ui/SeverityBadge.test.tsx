import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { SeverityBadge } from "./SeverityBadge";

describe("SeverityBadge", () => {
  it("大小写不敏感地映射严重度", () => {
    render(<SeverityBadge severity="critical" />);
    expect(screen.getByText("严重")).toBeInTheDocument();
  });

  it("未知严重度原样灰显", () => {
    render(<SeverityBadge severity="WEIRD" />);
    const el = screen.getByText("WEIRD");
    expect(el.className).toContain("text-ink-3");
  });

  it("暂定严重度显示 · 暂定 提示与 title", () => {
    render(<SeverityBadge severity="HIGH" provisional />);
    const el = screen.getByText("高危 · 暂定");
    expect(el).toHaveAttribute("title", "尚未完成独立影响证明，严重度为暂定评估");
  });
});
