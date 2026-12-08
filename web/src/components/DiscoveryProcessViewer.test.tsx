import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import DiscoveryProcessViewer, { buildCurlCommand, HttpEvidence } from "./DiscoveryProcessViewer";
import type { DiscoveryStep, HttpDiscoveryExchange, HttpRequestSnapshot } from "../api/types";

afterEach(cleanup);
const url = "https://reader:private@example.test/api/items?payload=" + "arbitrary%20data".repeat(100);
const exchange = {
  hop_index: 1,
  request: { method: "POST", url, headers: {}, body: "original body" },
  response: { status_code: 201, body: "original response" },
} as HttpDiscoveryExchange;

it("shows a compact endpoint without leaking credentials in title and reveals the exact request address on demand", () => {
  const { container } = render(<HttpEvidence exchanges={[exchange]} />);
  expect(container.querySelector('[title*="private"]')).toBeNull();
  expect(screen.getByText("原始请求报文")).toBeVisible();
  expect(screen.getByText("原始响应报文")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "完整地址" }));
  expect(container.querySelector(".evidence-address-original")?.textContent).toBe(url);
});

it("escapes shell metacharacters with single quotes in buildCurlCommand", () => {
  const cmd = buildCurlCommand({
    method: "POST; rm -rf /",
    url: "https://example.test/api?x=$(id)&y=`uname`'z",
    headers: {
      "X-Test": "$(whoami)`id`'ok",
    },
    body: "a='b' $(id)",
  } as unknown as HttpRequestSnapshot);
  expect(cmd).toContain("curl -i -X GET");
  expect(cmd).toContain("'https://example.test/api?x=$(id)&y=`uname`'\\''z'");
  expect(cmd).toContain("-H 'X-Test: $(whoami)`id`'\\''ok'");
  expect(cmd).toContain("--data 'a='\\''b'\\'' $(id)'");
});

it("uses structural headings for HTTP and terminal steps without verbose raw disclosures", () => {
  const steps: DiscoveryStep[] = [
    { index: 1, action_id: 7, kind: "HTTP", title: url, tool: "http_client", http_exchanges: [exchange] },
    {
      index: 2,
      action_id: 8,
      kind: "COMMAND",
      title: "原始观察".repeat(300),
      tool: "terminal",
      command: "original command",
      output: "original output",
    },
  ];
  const { container } = render(<DiscoveryProcessViewer steps={steps} />);
  expect(screen.getByRole("heading", { name: "POST https://example.test/api/items" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "命令执行" })).toBeVisible();
  expect(container.querySelector("h4")?.textContent).not.toContain("payload=");
  expect(container.querySelector("h4")?.textContent).not.toContain("private");
  expect(screen.queryByText("原归档说明")).toBeNull();
  expect(screen.queryByText("原始动作说明")).toBeNull();
});

it("prefers the saved semantic title and displays concise summary directly", () => {
  const steps: DiscoveryStep[] = [
    {
      index: 1,
      action_id: 7,
      kind: "HTTP",
      title: url,
      tool: "http_client",
      http_exchanges: [exchange],
      presentation: {
        title: "核对账号之间能否读取订单",
        summary: "此次材料用于核对访问边界，尚不能据此判断漏洞是否成立。",
        basis: "PURPOSE",
      },
    },
  ];
  const { container } = render(<DiscoveryProcessViewer steps={steps} />);
  expect(screen.getByRole("heading", { name: "核对账号之间能否读取订单" })).toBeVisible();
  expect(screen.queryByText("取证目的")).toBeNull();
  expect(container.querySelector("h4")?.textContent).not.toContain("https://");
  expect(screen.getByText("此次材料用于核对访问边界，尚不能据此判断漏洞是否成立。")).toBeVisible();
});
