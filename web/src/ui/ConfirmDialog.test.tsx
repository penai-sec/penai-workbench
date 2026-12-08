import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ConfirmProvider, useConfirm, useOptionalConfirm } from "./ConfirmDialog";

afterEach(cleanup);

function OptionalProbe() {
  const confirm = useOptionalConfirm();
  return <div data-testid="optional-result">{confirm ? "has-confirm" : "no-confirm"}</div>;
}

function QueueHarness({ onResult }: { onResult: (results: boolean[]) => void }) {
  const confirm = useConfirm();
  const triggerTwo = async () => {
    const p1 = confirm({ title: "第一个确认弹窗", confirmText: "确认一" });
    const p2 = confirm({ title: "第二个确认弹窗", confirmText: "确认二" });
    const [r1, r2] = await Promise.all([p1, p2]);
    onResult([r1, r2]);
  };
  return (
    <button type="button" onClick={() => void triggerTwo()}>
      连续触发两个确认
    </button>
  );
}

describe("ConfirmDialog", () => {
  it("useOptionalConfirm 在无 ConfirmProvider 时安全返回 null", () => {
    render(<OptionalProbe />);
    expect(screen.getByTestId("optional-result")).toHaveTextContent("no-confirm");
  });

  it("按 FIFO 顺序排队展示并发确认弹窗并分别 resolve Promise", async () => {
    let settled: boolean[] | undefined;
    render(
      <ConfirmProvider>
        <QueueHarness onResult={(r) => (settled = r)} />
      </ConfirmProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "连续触发两个确认" }));
    expect(await screen.findByText("第一个确认弹窗")).toBeInTheDocument();
    expect(screen.queryByText("第二个确认弹窗")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "确认一" }));
    expect(await screen.findByText("第二个确认弹窗")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    await waitFor(() => expect(settled).toEqual([true, false]));
  });
});
