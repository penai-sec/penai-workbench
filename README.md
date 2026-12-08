# PenAI Workbench

English | [简体中文](./README.zh-CN.md)

![License: AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)
![Node.js >=22](https://img.shields.io/badge/Node.js-%3E%3D22-339933.svg)
![React 18](https://img.shields.io/badge/React-18-61DAFB.svg)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6.svg)
![OpenAPI 3.1](https://img.shields.io/badge/Protocol-OpenAPI%203.1-6BA539.svg)

**PenAI Workbench** is the open-source standalone operator workbench and mobile portal (`/mobile`) for the PenAI ecosystem, built as a **React 18 SPA + zero-dependency stateless Node.js/TypeScript BFF gateway**.

> [!IMPORTANT]
> **Relationship with `PenAI Core` & Runtime Dependency**:
> - `PenAI Workbench` contains **only** the standalone user-facing Web SPA and stateless BFF proxy gateway. It does **not** include the autonomous penetration-testing execution engine, database, security toolchain, or admin console.
> - **This repository cannot execute security workflows standalone.** It depends on a running upstream **`PenAI Core`** instance (closed-source) — or any compatible backend fully implementing the open [spec/workbench-api-v1.openapi.json](./spec/workbench-api-v1.openapi.json) protocol — together with a user access token (`pai_wb_...`) issued by that upstream service.

---

## Highlights

- **Unprivileged & Stateless**: No database, no scanning binaries, and no sandbox privileges. The container runs as non-root `node` with a read-only root filesystem and `cap_drop: ALL`.
- **Zero Third-Party Runtime Dependencies in the Gateway**: Built solely on Node.js 22 standard library APIs (`node:http`, `node:https`, `node:crypto`, `node:fs`), minimizing supply-chain surface.
- **Dual Authentication Modes**: Supports `multi_user` (team deployments where each member connects with their own `pai_wb_...` token) and `single_token` (personal or dedicated deployments bound to `PENAI_USER_TOKEN`).
- **Defense-in-Depth BFF Isolation**: Encrypts upstream tokens in `AES-256-GCM` `HttpOnly` cookies, enforces double-submit CSRF and same-origin checks, locks a single upstream origin, and restricts API forwarding with an explicit allowlist/denylist.
- **Open Protocol Decoupling**: Communicates strictly over HTTP/SSE against [spec/workbench-api-v1.openapi.json](./spec/workbench-api-v1.openapi.json).

---

## Architecture & Authentication Flow

### System Boundary

```mermaid
flowchart LR
    U["Browser Desktop (/workbench, /projects) & Mobile H5 (/mobile)"]
    subgraph GW["PenAI Workbench BFF Gateway (Node 22 · :3000)"]
        SPA["Static SPA Hosting (gateway/public)"]
        AUTH["Cookie Sealing (AES-256-GCM) & Double-Submit CSRF"]
        ACL["Strict API Allowlist / Denylist & Path-Traversal Guard"]
        PROXY["Single-Origin HTTP/SSE Streaming Proxy"]
    end
    UP["Upstream PenAI Core or OpenAPI-Compatible Backend (PENAI_UPSTREAM_URL)"]

    U -->|"HTTPS / Cookie + x-csrf-token"| SPA
    U -->|"POST /wb-auth/connect & /api/*"| AUTH
    AUTH --> ACL --> PROXY
    PROXY -->|"Authorization: Bearer pai_wb_..."| UP
```

### Token Handshake & Request Forwarding (`multi_user`)

```mermaid
sequenceDiagram
    participant B as "Browser (React SPA)"
    participant G as "BFF Gateway (:3000)"
    participant U as "Upstream PenAI Core"

    B->>G: POST /wb-auth/connect (JSON token)
    G->>U: GET /api/workbench/v1/auth/introspect (Bearer token)
    U-->>G: 200 OK (user profile & capabilities)
    G-->>B: 200 OK + Set-Cookie (penai_wb_session [HttpOnly], penai_wb_csrf)

    B->>G: GET/POST /api/* (Cookie + x-csrf-token)
    G->>G: Verify same-origin, CSRF pair, allowlist, decrypt token
    G->>U: Forward request with Authorization: Bearer token
    U-->>G: JSON or SSE event stream
    G-->>B: Stream response (auto-clears cookies on upstream 401)
```

---

## Features & Route Map

| Route | View / Capability |
| :--- | :--- |
| `/connect` | Token connection page supporting `returnTo` redirect after handshake |
| `/workbench` | AI Copilot workspace with multi-turn intent orchestration and quick access to results |
| `/workbench/conversations/:conversationId` | Specific Copilot conversation session, private attachments, and work snapshots |
| `/workbench/results` | Structured results view for authorized projects and tasks |
| `/projects`, `/projects/:id` | Project workspace: create/version works, review authorized scope, and inspect deliverables |
| `/workbench/execution-runs/:id` | Read-only task execution detail view |
| `/reports/:taskId` | Structured assessment report reader and document download |
| `/vulnerabilities/:id` | Security case detail and deterministic evidence view |
| `/operation-approvals` | Approval queue for high-risk operations within the user's scope |
| `/workbench/skills` (`/skills`) | Browse and use authorized Agent Skills |
| `/workbench/mcp` (`/mcp`) | Inspect project-bound MCP services |
| `/mobile` | Lightweight mobile H5 portal tailored for mobile browsers and IM card links |

---

## Security & Isolation Model

The gateway (`gateway/src/server.ts`, `gateway/src/allowlist.ts`, `gateway/src/crypto.ts`, `gateway/src/proxy.ts`) enforces six layered controls:

1. **Sealed `HttpOnly` Session Cookies (`AES-256-GCM`)**: User tokens are authenticated-encrypted with `WORKBENCH_SESSION_SECRET` and stored in `penai_wb_session` (`HttpOnly`, `SameSite=Lax`, 7-day TTL). Browser JavaScript never reads the raw token; any upstream `401` response automatically clears session cookies.
2. **Same-Origin & Double-Submit CSRF Protection**: Non-`GET`/`HEAD`/`OPTIONS` browser requests must satisfy `Origin` / `Sec-Fetch-Site` same-origin checks and present a matching `x-csrf-token` header against the `penai_wb_csrf` cookie (verified in constant time).
3. **Strict API Route Allowlist & Denylist**:
   - Rejects path-traversal sequences (`..`, `\`) and invalid URL encodings before routing.
   - **Allowed prefixes (13)**: `/api/workbench/v1`, `/api/copilot`, `/api/operation-approvals`, `/api/interventions`, `/api/skills`, `/api/mcp`, `/api/tasks`, `/api/projects`, `/api/vulnerabilities`, `/api/security-cases`, `/api/attack-graph`, `/api/im`, `/api/src-operations`.
   - **Explicitly denied prefixes (20) & patterns**: Blocks admin, system, authentication, credential, asset-inventory, and raw-log endpoints including `/api/admin`, `/api/copilot/admin`, `/api/system`, `/api/proxy-pool`, `/api/dashboard`, `/api/metrics`, `/api/im/settings`, `/api/auth`, `/api/operation-approvals/settings`, `/api/bounty-programs`, `/api/pentest-engagements`, `/api/execution-runs`, `/api/assets`, `/api/asset-intelligence`, `/api/experiments`, `/api/credentials`, `/api/report-exports`, `/api/runtime-capabilities`, `/api/nday`, `/api/vuln-watches`, plus `/api/projects/*/assets|asset-intelligence|credentials` and `/api/tasks/*/raw-log`.
4. **Single-Upstream Origin Lock (SSRF Prevention)**: `PENAI_UPSTREAM_URL` accepts only an `http:` or `https:` origin without path, credentials, query, or hash; clients cannot override the upstream target.
5. **Brute-Force Rate Limiting**: `POST /wb-auth/connect` tracks `401`/`403` failures per client IP (20 failures within 60 seconds triggers a 60-second `429` lockout with `Retry-After`). Client IP is parsed right-to-left from `X-Forwarded-For` only when the direct peer matches `WORKBENCH_TRUSTED_PROXIES`.
6. **Security Headers & Non-Privileged Runtime**: Sets strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Cache-Control: no-store` on API/auth paths.

---

## Quick Start

### Prerequisites

- A reachable upstream **`PenAI Core`** service (or an OpenAPI-compatible backend implementing `workbench-api-v1`)
- A valid workbench access token (`pai_wb_...`) issued by your upstream administrator
- **Docker** (recommended) or **Node.js ≥ 22**

### Option 1: Docker Compose (Recommended)

```bash
cp .env.example .env

# Generate a persistent 32-byte hex session secret and set PENAI_UPSTREAM_URL in .env
openssl rand -hex 32

docker compose up -d --build
```

Verify the gateway is healthy:

```bash
curl -fsS http://127.0.0.1:3000/health
```

Open `http://<workbench-host>:3000` in your browser and connect with your `pai_wb_...` token.

### Option 2: Local Build & Run (Node.js ≥ 22)

```bash
npm ci
npm test
npm run build

export WORKBENCH_SESSION_SECRET="$(openssl rand -hex 32)"
export PENAI_UPSTREAM_URL=http://127.0.0.1:8000
npm start
```

### Local Development (Hot Reload)

Run the BFF gateway and Vite dev server in two terminals:

```bash
# Terminal 1: BFF gateway (:3000)
export PENAI_UPSTREAM_URL=http://127.0.0.1:8000
export WORKBENCH_SESSION_SECRET="$(openssl rand -hex 32)"
npm run dev:gateway

# Terminal 2: Vite SPA dev server (:5174, proxies /api and /wb-auth to :3000)
npm run dev:web
```

---

## Configuration Reference

| Variable | Default | Required | Description |
| :--- | :--- | :--- | :--- |
| `PENAI_UPSTREAM_URL` | `http://127.0.0.1:8000` | Yes | Upstream origin (`http://` or `https://` only, no path/query/credentials) |
| `WORKBENCH_HOST` | `0.0.0.0` | No | Gateway bind host (`0.0.0.0` in Docker) |
| `WORKBENCH_PORT` | `3000` | No | Gateway listen port |
| `WORKBENCH_PUBLISHED_PORT` | `3000` | No | Host port mapped by `docker-compose.yml` |
| `WORKBENCH_AUTH_MODE` | `multi_user` | No | `multi_user` (per-user token login) or `single_token` (fixed token) |
| `PENAI_USER_TOKEN` | Empty | If `single_token` | Static Bearer token used when `WORKBENCH_AUTH_MODE=single_token` |
| `WORKBENCH_SESSION_SECRET` | Ephemeral random | Strongly recommended | 32+ byte secret for `AES-256-GCM` cookie sealing (ephemeral resets on restart) |
| `WORKBENCH_COOKIE_SECURE` | `false` | Production HTTPS | Set to `true` when served over HTTPS |
| `WORKBENCH_TRUSTED_PROXIES` | Empty | Behind proxy | Comma-separated proxy IPs/CIDRs trusted to supply `X-Forwarded-For` |
| `WORKBENCH_STATIC_DIR` | `gateway/public` | No | Directory containing built SPA assets |
| `WORKBENCH_DEV_GATEWAY_URL` | `http://127.0.0.1:3000` | No | Dev-only target used by Vite proxy (`npm run dev:web`) |

---

## Production Hardening & Reverse Proxy

When exposing **PenAI Workbench** behind a reverse proxy (Nginx, Caddy, or a cloud load balancer):

1. **Terminate TLS & Protect Cookies**:
   - Serve the workbench strictly over HTTPS and set `WORKBENCH_COOKIE_SECURE=true`.
   - Set a persistent high-entropy `WORKBENCH_SESSION_SECRET` (`openssl rand -hex 32`); share the same secret across replicas if running multiple instances.
2. **Disable Response Buffering for Streaming Endpoints**:
   - Ensure `/api/` disables proxy buffering so AI Copilot SSE streams flush in real time:
   ```nginx
   location / {
       proxy_pass http://127.0.0.1:3000;
       proxy_http_version 1.1;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
       proxy_buffering off;
       proxy_cache off;
       proxy_read_timeout 3600s;
   }
   ```
3. **Restrict Trusted Proxies**:
   - Set `WORKBENCH_TRUSTED_PROXIES` exclusively to the exact IP/CIDR of your reverse proxy (for example `127.0.0.1` or `10.0.0.10/32`). Never use `0.0.0.0/0`; leaving it empty ignores inbound `X-Forwarded-For` headers to prevent IP spoofing.
4. **Keep Container Least-Privilege Defaults**:
   - Retain `read_only: true`, `cap_drop: [ALL]`, and `no-new-privileges:true` from [docker-compose.yml](./docker-compose.yml).

---

## Open Protocol & Custom Upstream Integration

The full contract between `PenAI Workbench` and its upstream backend is specified in [spec/workbench-api-v1.openapi.json](./spec/workbench-api-v1.openapi.json) (**OpenAPI 3.1.0**, `v1.0.0`, 181 endpoint paths). Any backend implementing this protocol can connect to the workbench.

### Required Upstream Handshake Endpoints

- `GET /api/workbench/v1/health`: Lightweight upstream health probe.
- `GET /api/workbench/v1/auth/introspect`: Validates `Authorization: Bearer <token>` and returns user identity, role, and capabilities during `/wb-auth/connect`.

### BFF Gateway Endpoints

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/health` | `GET` | Gateway liveness & active `auth_mode` |
| `/wb-auth/status` | `GET` | Current connection state and CSRF cookie bootstrap |
| `/wb-auth/connect` | `POST` | Validate token via upstream introspect and issue sealed cookies (`multi_user`) |
| `/wb-auth/disconnect` | `POST` | Clear session & CSRF cookies (CSRF-protected) |
| `/api/*` | `*` | Allowlist-filtered proxy forwarding with `Bearer` injection and SSE support |

---

## Project Structure & Testing

```text
penai-workbench/
├── gateway/
│   ├── src/                 # Stateless BFF gateway (config, allowlist, crypto, proxy, server)
│   ├── public/              # Built SPA static bundle output
│   └── package.json
├── web/
│   ├── src/                 # React 18 SPA (pages, components, shell, api, hooks, ui)
│   ├── vite.config.ts
│   └── package.json
├── spec/
│   └── workbench-api-v1.openapi.json
├── Dockerfile               # Two-stage Node 22 Alpine non-root image
├── docker-compose.yml       # Unprivileged read-only compose definition
├── .env.example
├── CONTRIBUTING.md
├── SECURITY.md
├── LICENSE
└── NOTICE
```

Run the full test suite (Gateway + Web Vitest suites) and production build:

```bash
npm test
npm run build
```

---

## Contributing, Security & License

- **Contributing**: See [CONTRIBUTING.md](./CONTRIBUTING.md) for development guidelines and gateway security invariants.
- **Security**: Please report vulnerabilities privately per [SECURITY.md](./SECURITY.md); never post tokens, secrets, or target details in public issues.
- **License**: Licensed under **GNU Affero General Public License v3.0 only (`AGPL-3.0-only`)** — see [LICENSE](./LICENSE) and [NOTICE](./NOTICE).
  - Under `AGPL-3.0-only` Section 13, anyone who modifies this workbench and operates it over a network must make the corresponding source code available to users.
  - `AGPL-3.0-only` applies **solely** to this `PenAI Workbench` repository. It does **not** cover the closed-source `PenAI Core` backend, admin console, or security execution engine, and grants no trademark rights.
