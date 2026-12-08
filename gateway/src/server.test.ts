import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { isAllowedWorkbenchApiPath } from "./allowlist.js";
import type { GatewayConfig } from "./config.js";
import { openSession, sealSession } from "./crypto.js";
import { extractClientIp } from "./proxy.js";
import { createGatewayServer, WB_CSRF_COOKIE, WB_SESSION_COOKIE } from "./server.js";

function extractCookies(setCookieHeaders: string[] | undefined): Record<string, string> {
  const jar: Record<string, string> = {};
  for (const raw of setCookieHeaders || []) {
    const first = raw.split(";")[0];
    const idx = first.indexOf("=");
    if (idx > 0) {
      jar[first.slice(0, idx)] = decodeURIComponent(first.slice(idx + 1));
    }
  }
  return jar;
}

describe("workbench gateway allowlist & proxy", () => {
  let upstream: http.Server;
  let upstreamUrl: string;
  let gateway: http.Server;
  let gatewayUrl: string;
  let staticDir: string;
  let receivedHeaders: Record<string, string | string[] | undefined>[] = [];
  let validToken = "pai_wb_test1234_validtoken";

  beforeAll(async () => {
    staticDir = fs.mkdtempSync(path.join(os.tmpdir(), "wb-static-"));
    fs.writeFileSync(path.join(staticDir, "index.html"), "<!doctype html><html><body>WB_INDEX</body></html>");
    fs.mkdirSync(path.join(staticDir, "assets"));
    fs.writeFileSync(path.join(staticDir, "assets", "app.js"), "console.log('wb');");

    upstream = http.createServer((req, res) => {
      receivedHeaders.push({ url: req.url, ...req.headers });
      const auth = req.headers.authorization || "";
      if (req.url === "/api/workbench/v1/auth/introspect") {
        if (auth !== `Bearer ${validToken}`) {
          res.writeHead(401, { "content-type": "application/json" });
          res.end(JSON.stringify({ detail: "invalid token" }));
          return;
        }
        res.writeHead(200, { "content-type": "application/json", "set-cookie": "upstream_leak=1" });
        res.end(JSON.stringify({ user: { id: 2, username: "alice", role: "user" }, audience: "workbench" }));
        return;
      }
      if (req.url === "/api/copilot/bootstrap") {
        if (auth !== `Bearer ${validToken}`) {
          res.writeHead(401, { "content-type": "application/json" });
          res.end(JSON.stringify({ detail: "revoked" }));
          return;
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: true, user: "alice" }));
        return;
      }
      if (req.url === "/api/copilot/conversations" && req.method === "POST") {
        res.writeHead(201, { "content-type": "application/json" });
        res.end(JSON.stringify({ id: 99 }));
        return;
      }
      if (req.url === "/api/copilot/conversations/99/events") {
        res.writeHead(200, { "content-type": "text/event-stream" });
        res.write("event: assistant.delta\ndata: {\"content\":\"hi\"}\n\n");
        setTimeout(() => {
          if (!res.writableEnded) {
            res.write("event: assistant.done\ndata: {}\n\n");
            res.end();
          }
        }, 30);
        return;
      }
      res.writeHead(404, { "content-type": "application/json" });
      res.end(JSON.stringify({ detail: "upstream not found" }));
    });

    await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
    const uAddr = upstream.address() as { port: number };
    upstreamUrl = `http://127.0.0.1:${uAddr.port}`;

    const config: GatewayConfig = {
      host: "127.0.0.1",
      port: 0,
      upstreamUrl,
      authMode: "multi_user",
      userToken: "",
      sessionSecret: "test-secret-key-32-bytes-minimum!!",
      cookieSecure: false,
      staticDir,
    };
    gateway = createGatewayServer(config);
    await new Promise<void>((resolve) => gateway.listen(0, "127.0.0.1", resolve));
    const gAddr = gateway.address() as { port: number };
    gatewayUrl = `http://127.0.0.1:${gAddr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => gateway.close(() => resolve()));
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
    fs.rmSync(staticDir, { recursive: true, force: true });
  });

  it("blocks admin routes and traversal in allowlist", () => {
    expect(isAllowedWorkbenchApiPath("/api/copilot/bootstrap")).toBe(true);
    expect(isAllowedWorkbenchApiPath("/api/workbench/v1/auth/introspect")).toBe(true);
    expect(isAllowedWorkbenchApiPath("/api/tasks/12/logs")).toBe(true);
    expect(isAllowedWorkbenchApiPath("/api/security-cases/5/policy")).toBe(true);
    expect(isAllowedWorkbenchApiPath("/api/copilot/admin/users")).toBe(false);
    expect(isAllowedWorkbenchApiPath("/api/admin/tokens")).toBe(false);
    expect(isAllowedWorkbenchApiPath("/api/system/config")).toBe(false);
    expect(isAllowedWorkbenchApiPath("/api/dashboard/stats")).toBe(false);
    expect(isAllowedWorkbenchApiPath("/api/auth/login")).toBe(false);
    expect(isAllowedWorkbenchApiPath("/api/copilot/../admin/users")).toBe(false);
  });

  it("connects with token, seals session cookie, strips upstream cookies, enforces CSRF, and streams SSE", async () => {
    receivedHeaders = [];

    const initialStatus = await fetch(`${gatewayUrl}/wb-auth/status`).then((r) => r.json());
    expect(initialStatus).toEqual({ auth_mode: "multi_user", connected: false, upstream_configured: true });

    const unauth = await fetch(`${gatewayUrl}/api/copilot/bootstrap`);
    expect(unauth.status).toBe(401);

    const badConnect = await fetch(`${gatewayUrl}/wb-auth/connect`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: "wrong" }),
    });
    expect(badConnect.status).toBe(401);

    const okConnect = await fetch(`${gatewayUrl}/wb-auth/connect`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: validToken }),
    });
    expect(okConnect.status).toBe(200);
    const connectJson = (await okConnect.json()) as { user: { username: string } };
    expect(connectJson.user.username).toBe("alice");

    const cookies = extractCookies(okConnect.headers.getSetCookie());
    expect(cookies[WB_SESSION_COOKIE]).toBeTruthy();
    expect(cookies[WB_CSRF_COOKIE]).toBeTruthy();
    // Never forward upstream Set-Cookie or leak token plaintext in cookies
    expect(cookies.upstream_leak).toBeUndefined();
    expect(cookies[WB_SESSION_COOKIE]).not.toContain(validToken);

    const cookieHeader = `${WB_SESSION_COOKIE}=${encodeURIComponent(cookies[WB_SESSION_COOKIE])}; ${WB_CSRF_COOKIE}=${encodeURIComponent(cookies[WB_CSRF_COOKIE])}`;

    const boot = await fetch(`${gatewayUrl}/api/copilot/bootstrap`, {
      headers: { cookie: cookieHeader },
    });
    expect(boot.status).toBe(200);
    expect(await boot.json()).toEqual({ ok: true, user: "alice" });
    expect(receivedHeaders.at(-1)?.authorization).toBe(`Bearer ${validToken}`);
    expect(receivedHeaders.at(-1)?.cookie).toBeUndefined();

    // Admin path rejected at gateway before hitting upstream
    const adminBlocked = await fetch(`${gatewayUrl}/api/copilot/admin/users`, {
      headers: { cookie: cookieHeader },
    });
    expect(adminBlocked.status).toBe(404);

    // CSRF required for mutating requests
    const missingCsrf = await fetch(`${gatewayUrl}/api/copilot/conversations`, {
      method: "POST",
      headers: { cookie: cookieHeader, "content-type": "application/json" },
      body: "{}",
    });
    expect(missingCsrf.status).toBe(403);

    const withCsrf = await fetch(`${gatewayUrl}/api/copilot/conversations`, {
      method: "POST",
      headers: {
        cookie: cookieHeader,
        "x-csrf-token": cookies[WB_CSRF_COOKIE],
        "content-type": "application/json",
      },
      body: "{}",
    });
    expect(withCsrf.status).toBe(201);

    // SSE stream forwarding
    const sse = await fetch(`${gatewayUrl}/api/copilot/conversations/99/events`, {
      headers: { cookie: cookieHeader },
    });
    expect(sse.status).toBe(200);
    expect(sse.headers.get("content-type")).toContain("text/event-stream");
    const sseText = await sse.text();
    expect(sseText).toContain("assistant.delta");
    expect(sseText).toContain("assistant.done");

    // 401 from upstream clears local auth cookies
    validToken = "pai_wb_rotated_new";
    const revokedResp = await fetch(`${gatewayUrl}/api/copilot/bootstrap`, {
      headers: { cookie: cookieHeader },
    });
    expect(revokedResp.status).toBe(401);
    const cleared = extractCookies(revokedResp.headers.getSetCookie());
    expect(cleared[WB_SESSION_COOKIE]).toBe("");
  });

  it("supports single_token mode and SPA fallback", async () => {
    const singleServer = createGatewayServer({
      host: "127.0.0.1",
      port: 0,
      upstreamUrl,
      authMode: "single_token",
      userToken: validToken,
      sessionSecret: "test-secret-key-32-bytes-minimum!!",
      cookieSecure: false,
      staticDir,
    });
    await new Promise<void>((resolve) => singleServer.listen(0, "127.0.0.1", resolve));
    const addr = singleServer.address() as { port: number };
    const base = `http://127.0.0.1:${addr.port}`;
    try {
      const status = await fetch(`${base}/wb-auth/status`).then((r) => r.json());
      expect(status).toEqual({ auth_mode: "single_token", connected: true, upstream_configured: true });

      const statusResp = await fetch(`${base}/wb-auth/status`);
      const singleCookies = extractCookies(statusResp.headers.getSetCookie());
      expect(singleCookies[WB_CSRF_COOKIE]).toBeTruthy();

      const boot = await fetch(`${base}/api/copilot/bootstrap`);
      expect(boot.status).toBe(200);

      // single_token 模式下，浏览器写请求同样强制校验 X-CSRF-Token
      const blockedWrite = await fetch(`${base}/api/copilot/conversations`, {
        method: "POST",
        headers: {
          cookie: `${WB_CSRF_COOKIE}=${encodeURIComponent(singleCookies[WB_CSRF_COOKIE])}`,
          "content-type": "application/json",
        },
        body: "{}",
      });
      expect(blockedWrite.status).toBe(403);

      const allowedWrite = await fetch(`${base}/api/copilot/conversations`, {
        method: "POST",
        headers: {
          cookie: `${WB_CSRF_COOKIE}=${encodeURIComponent(singleCookies[WB_CSRF_COOKIE])}`,
          "x-csrf-token": singleCookies[WB_CSRF_COOKIE],
          "content-type": "application/json",
        },
        body: "{}",
      });
      expect(allowedWrite.status).toBe(201);

      const spa = await fetch(`${base}/workbench/conversations/1`);
      expect(spa.status).toBe(200);
      expect(await spa.text()).toContain("WB_INDEX");
    } finally {
      await new Promise<void>((resolve) => singleServer.close(() => resolve()));
    }
  });

  it("blocks denied nested routes, malformed request lines, cross-origin mutations, invalid content-type, brute-force, expired sessions, and spoofed XFF", async () => {
    // 1) 嵌套敏感路由隔离：屏蔽管理面敏感端点，放行 copilot 子路径
    expect(isAllowedWorkbenchApiPath("/api/projects/1/assets")).toBe(false);
    expect(isAllowedWorkbenchApiPath("/api/projects/1/asset-intelligence")).toBe(false);
    expect(isAllowedWorkbenchApiPath("/api/projects/1/credentials")).toBe(false);
    expect(isAllowedWorkbenchApiPath("/api/tasks/1/raw-log")).toBe(false);
    expect(isAllowedWorkbenchApiPath("/api/copilot/projects/1/assets")).toBe(true);

    // 2) openSession 过期时间强制校验
    const secret = "test-secret-key-32-bytes-minimum!!";
    const expiredSealed = sealSession(
      { token: validToken, issuedAt: Date.now() - 8 * 24 * 60 * 60 * 1000 },
      secret,
    );
    expect(openSession(expiredSealed, secret)).toBeNull();

    // 3) X-Forwarded-For 受信代理链校验与防伪造
    const untrustedReq = {
      socket: { remoteAddress: "203.0.113.50" },
      headers: { "x-forwarded-for": "1.2.3.4" },
    } as unknown as http.IncomingMessage;
    expect(extractClientIp(untrustedReq, ["127.0.0.1"])).toBe("203.0.113.50");

    const trustedChainReq = {
      socket: { remoteAddress: "127.0.0.1" },
      headers: { "x-forwarded-for": "9.9.9.9, 198.51.100.7, 10.0.0.2" },
    } as unknown as http.IncomingMessage;
    expect(extractClientIp(trustedChainReq, ["127.0.0.1", "10.0.0.0/8"])).toBe("198.51.100.7");

    // 4) 畸形 req.url（//evil.com、反斜杠、绝对 URL）返回 400 且网关保持健康
    const gwUrl = new URL(gatewayUrl);
    const sendRawPath = (rawTarget: string): Promise<number> =>
      new Promise((resolve, reject) => {
        const sock = net.connect(Number(gwUrl.port), "127.0.0.1", () => {
          sock.write(`GET ${rawTarget} HTTP/1.1\r\nHost: 127.0.0.1:${gwUrl.port}\r\nConnection: close\r\n\r\n`);
        });
        let data = "";
        sock.on("data", (chunk) => {
          data += chunk.toString("utf8");
        });
        sock.on("end", () => {
          const match = data.match(/^HTTP\/1\.1\s+(\d+)/);
          resolve(match ? Number(match[1]) : 0);
        });
        sock.on("error", reject);
      });
    expect(await sendRawPath("//evil.com/api/tasks")).toBe(400);
    expect(await sendRawPath("http://evil.com/api/tasks")).toBe(400);
    expect(await sendRawPath("/api/tasks\\..\\admin")).toBe(400);
    expect((await fetch(`${gatewayUrl}/health`)).status).toBe(200);

    // 5) 跨站 Origin 发起写请求被拒绝
    const crossOrigin = await fetch(`${gatewayUrl}/wb-auth/connect`, {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        "content-type": "application/json",
      },
      body: JSON.stringify({ token: validToken }),
    });
    expect(crossOrigin.status).toBe(403);

    // 6) /wb-auth/connect 非 JSON 返回 415；/wb-auth/disconnect 缺少 CSRF 返回 403
    const wrongCt = await fetch(`${gatewayUrl}/wb-auth/connect`, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ token: validToken }),
    });
    expect(wrongCt.status).toBe(415);

    const conn = await fetch(`${gatewayUrl}/wb-auth/connect`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: validToken }),
    });
    expect(conn.status).toBe(200);
    const connCookies = extractCookies(conn.headers.getSetCookie());
    const cookieHeader = `${WB_SESSION_COOKIE}=${encodeURIComponent(connCookies[WB_SESSION_COOKIE])}; ${WB_CSRF_COOKIE}=${encodeURIComponent(connCookies[WB_CSRF_COOKIE])}`;

    const badNested = await fetch(`${gatewayUrl}/api/projects/1/assets`, {
      headers: { cookie: cookieHeader },
    });
    expect(badNested.status).toBe(404);

    const badDisconnect = await fetch(`${gatewayUrl}/wb-auth/disconnect`, {
      method: "POST",
      headers: { cookie: cookieHeader },
    });
    expect(badDisconnect.status).toBe(403);

    // 7) 连续失败 20 次触发 429 IP 限流
    for (let i = 0; i < 20; i += 1) {
      const bad = await fetch(`${gatewayUrl}/wb-auth/connect`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: "pai_wb_bad_token" }),
      });
      expect(bad.status).toBe(401);
    }
    const throttled = await fetch(`${gatewayUrl}/wb-auth/connect`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: validToken }),
    });
    expect(throttled.status).toBe(429);
  });
});
