import crypto from "node:crypto";
import path from "node:path";

export type WorkbenchAuthMode = "multi_user" | "single_token";

export interface GatewayConfig {
  host: string;
  port: number;
  upstreamUrl: string;
  authMode: WorkbenchAuthMode;
  userToken: string;
  sessionSecret: string;
  cookieSecure: boolean;
  staticDir: string;
  trustedProxies?: string[];
}

export function normalizeUpstreamUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) {
    throw new Error("PENAI_UPSTREAM_URL is required");
  }
  const parsed = new URL(trimmed);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("PENAI_UPSTREAM_URL must use http or https protocol");
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error("PENAI_UPSTREAM_URL must not contain credentials, query, or hash");
  }
  if (parsed.pathname && parsed.pathname !== "/") {
    throw new Error("PENAI_UPSTREAM_URL must be an origin without path");
  }
  return parsed.origin;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): GatewayConfig {
  const host = (env.WORKBENCH_HOST || "0.0.0.0").trim();
  const port = Number(env.WORKBENCH_PORT || "3000");
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid WORKBENCH_PORT: ${env.WORKBENCH_PORT}`);
  }

  const upstreamUrl = normalizeUpstreamUrl(env.PENAI_UPSTREAM_URL || "http://127.0.0.1:8000");

  const rawMode = (env.WORKBENCH_AUTH_MODE || "multi_user").trim();
  if (rawMode !== "multi_user" && rawMode !== "single_token") {
    throw new Error(`WORKBENCH_AUTH_MODE must be 'multi_user' or 'single_token', got: ${rawMode}`);
  }
  const authMode: WorkbenchAuthMode = rawMode;

  const userToken = (env.PENAI_USER_TOKEN || "").trim();
  if (authMode === "single_token" && !userToken) {
    throw new Error("PENAI_USER_TOKEN is required when WORKBENCH_AUTH_MODE=single_token");
  }

  let sessionSecret = (env.WORKBENCH_SESSION_SECRET || "").trim();
  if (!sessionSecret) {
    sessionSecret = crypto.randomBytes(32).toString("hex");
    console.warn(
      "[workbench-gateway] WORKBENCH_SESSION_SECRET is not set; generated an ephemeral secret (sessions will reset on restart).",
    );
  }

  const cookieSecureEnv = (env.WORKBENCH_COOKIE_SECURE || "").trim().toLowerCase();
  const cookieSecure =
    cookieSecureEnv === "true"
      ? true
      : cookieSecureEnv === "false"
        ? false
        : false;

  const staticDir = path.resolve(
    env.WORKBENCH_STATIC_DIR || path.resolve(import.meta.dirname, "../public"),
  );

  const trustedProxies = String(env.WORKBENCH_TRUSTED_PROXIES || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (!cookieSecure && !["127.0.0.1", "localhost", "::1"].includes(host)) {
    console.warn(
      "[workbench-gateway] WORKBENCH_COOKIE_SECURE=false on a non-loopback host; enable HTTPS and set WORKBENCH_COOKIE_SECURE=true in production.",
    );
  }

  return {
    host,
    port,
    upstreamUrl,
    authMode,
    userToken,
    sessionSecret,
    cookieSecure,
    staticDir,
    trustedProxies,
  };
}
