import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import api from "../api/client";
import ReceiptImageButton from "./ReceiptImageButton";

vi.mock("../api/client", () => ({ default: { get: vi.fn() } }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("renders the selected action receipt and downloads the current page", async () => {
  const createObjectURL = vi.fn().mockReturnValueOnce("blob:page-1").mockReturnValueOnce("blob:page-2");
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }));
  vi.mocked(api.get).mockResolvedValue({ data: new Blob(["fixture"]), headers: { "x-receipt-pages": "2" } });
  render(<ReceiptImageButton taskId={7} actionId={81} />);
  expect(api.get).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "查看回执图" }));
  expect(await screen.findByAltText("动作 #81 的回执图，第 1 页")).toHaveAttribute("src", "blob:page-1");
  fireEvent.click(screen.getByRole("button", { name: "下一页" }));
  expect(await screen.findByAltText("动作 #81 的回执图，第 2 页")).toHaveAttribute("src", "blob:page-2");
  expect(api.get).toHaveBeenLastCalledWith("/api/tasks/7/actions/81/receipt-image",
    expect.objectContaining({ params: { page: 2 }, responseType: "blob" }));
  expect(screen.getByRole("link", { name: "下载 PNG" })).toHaveAttribute("download", "receipt-81-2.png");
  fireEvent.click(screen.getByRole("button", { name: "关闭" }));
  await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith("blob:page-2"));
});
