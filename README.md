# PenAI Workbench（独立工作台）

PenAI 员工工作台与手机控制端（`/mobile`）的独立发行版本，采用 **React SPA + 极简无状态 Node/TypeScript BFF 网关** 架构：

- **零特权、无数据库**：仅包含工作台前端静态资源与流式代理网关，不依赖 PostgreSQL、沙箱或安全扫描工具链。
- **按用户 Token 连接**：支持 `multi_user`（每位员工输入管理员签发的 `pai_wb_...` 令牌接入）和 `single_token`（个人本地直连）两种模式。
- **OPSEC 与边界隔离**：
  - Token 由网关使用 `AES-256-GCM` 密封存入 `HttpOnly` Cookie，浏览器 JavaScript 无法读取明文；
  - 网关强制白名单转发工作台接口，任何管理控制台接口（`/api/admin/*`、`/api/system/*`、`/api/copilot/admin/*` 等）均被直接阻断；
  - 锁定单一上游地址 `PENAI_UPSTREAM_URL`，禁止前端切换集群，杜绝 SSRF。

---

## 快速启动

### 1. 准备访问令牌
由 PenAI 管理端管理员在 **「用户管理 → 工作台令牌」** 页面（或通过 CLI `penai user token create <username> --name <label>`）为成员签发专属令牌。

### 2. Docker 一键独立部署（推荐）

```bash
cp .env.example .env
# 编辑 .env，设置 PENAI_UPSTREAM_URL 与 WORKBENCH_SESSION_SECRET
docker compose up -d --build
```

访问 `http://<workbench-host>:3000` 即可输入工作台令牌连接。

> 若使用反向代理（Nginx/Caddy）暴露 HTTPS，建议：
> 1. 设置 `WORKBENCH_COOKIE_SECURE=true`，并使用 `openssl rand -hex 32` 生成高熵 `WORKBENCH_SESSION_SECRET`；
> 2. 仅将 `WORKBENCH_TRUSTED_PROXIES` 设置为实际前置反代的固定 IP / CIDR（默认 `127.0.0.1`），以便网关从右向左提取真实客户端 IP；
> 3. 为 `/api/` SSE 流式接口关闭响应缓冲（例如 Nginx `proxy_buffering off;`）；
> 4. 在上游 `PenAI Core` 管理端配置 `TRUSTED_PROXIES=<工作台网关IP>` 与 `WORKBENCH_PUBLIC_URL=https://<工作台域名>`；若对外独立暴露工作台上游接入端口，建议在上游工作台入口实例开启 `ENABLE_ADMIN_CONSOLE_SURFACE=false`、`ENABLE_API_DOCS=false`、`EXPOSE_READY_DETAILS=false`，并将管理控制台隔离在仅内网/VPN 可达的网络平面。

### 3. 本地源码开发 / 构建

需要 Node.js >= 22：

```bash
npm ci
npm test
npm run build

# 生成高熵会话密钥并启动网关（监听 :3000）
export WORKBENCH_SESSION_SECRET="$(openssl rand -hex 32)"
PENAI_UPSTREAM_URL=http://127.0.0.1:8000 npm start
```

前端开发热更新：
```bash
npm run dev:gateway   # 终端 1：启动 BFF 网关 (:3000)
npm run dev:web       # 终端 2：启动 Vite (:5174)，自动代理 /api 和 /wb-auth 到 :3000
```

## 开放接入协议

工作台对接规范见 [spec/workbench-api-v1.openapi.json](spec/workbench-api-v1.openapi.json)。任何兼容该协议与 Bearer Token 握手端点的后端均可接入本工作台。

## 开源协议与范围

本仓库代码（`PenAI Workbench`，包含前端 SPA 与无状态 BFF 网关）基于 **GNU Affero General Public License v3.0 only (`AGPL-3.0-only`)** 开源，详见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。

- 任何对本工作台源码的修改若通过网络向用户提供服务（SaaS/Web 服务形式），均须依照 `AGPL-3.0-only` 第 13 条向用户提供完整对应源码。
- `AGPL-3.0-only` 仅适用于本工作台仓库本身，**不包含**闭源的 `PenAI Core` 服务端、管理控制台与自动化安全检测引擎，也不授予任何商标权。安全漏洞请遵循 [SECURITY.md](SECURITY.md) 私密披露。
