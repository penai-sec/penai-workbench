import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Button } from "./Button";

describe("Button", () => {
  it("primary 变体带强调色底", () => {
    render(<Button variant="primary">发起任务</Button>);
    expect(screen.getByText("发起任务").className).toContain("bg-accent");
  });

  it("点击触发回调且默认不提交表单", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>保存</Button>);
    const btn = screen.getByText("保存");
    expect(btn.getAttribute("type")).toBe("button");
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("disabled 时不触发点击", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        不可用
      </Button>,
    );
    fireEvent.click(screen.getByText("不可用"));
    expect(onClick).not.toHaveBeenCalled();
  });
});
