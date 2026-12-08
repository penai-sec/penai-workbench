import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Pencil, Trash2 } from "lucide-react";
import { RowAction } from "./RowAction";
import { ConfirmProvider } from "./ConfirmDialog";

function renderWithConfirm(ui: React.ReactElement) {
  return render(<ConfirmProvider>{ui}</ConfirmProvider>);
}

describe("RowAction", () => {
  it("行内操作以可访问名称呈现,悬停有 Tooltip 提示", () => {
    renderWithConfirm(<RowAction label="编辑资产" onClick={() => {}}><Pencil /></RowAction>);
    const btn = screen.getByRole("button", { name: "编辑资产" });
    expect(btn).toBeInTheDocument();
    expect(btn.getAttribute("title")).toBe("编辑资产");
  });

  it("danger 形态悬停呈现 danger 色而非常驻色块", () => {
    renderWithConfirm(<RowAction label="删除" danger onClick={() => {}}><Trash2 /></RowAction>);
    expect(screen.getByRole("button", { name: "删除" }).className).toContain("hover:text-danger");
  });

  it("传 confirm 时点击先确认,确认后才执行", async () => {
    const onConfirm = vi.fn();
    renderWithConfirm(
      <RowAction
        label="删除记录"
        danger
        confirm={{ title: "删除?", confirmText: "删除", danger: true }}
        onConfirm={onConfirm}
      >
        <Trash2 />
      </RowAction>,
    );
    fireEvent.click(screen.getByRole("button", { name: "删除记录" }));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "删除" }));
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledOnce());
  });
});
