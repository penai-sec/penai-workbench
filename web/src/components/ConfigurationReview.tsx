import { useEffect } from "react";
import { AlertTriangle, Info, Trash2 } from "lucide-react";
import { registerChangeReviewer, type ChangeReview } from "../api/client";
import { useConfirm } from "../ui";

// 常见业务对象与 URL 路径的通用类型语义映射
const RESOURCE_TYPE_MAP: Record<string, string> = {
  projects: "业务项目",
  tasks: "执行任务",
  assets: "资产对象",
  findings: "漏洞发现",
  credentials: "凭据档案",
  skills: "技能插件",
  servers: "MCP 服务",
  users: "用户账号",
  schedules: "监控计划",
  env: "环境变量",
  config: "系统配置",
};

// 常见字段名的中文语义映射
const FIELD_LABEL_MAP: Record<string, string> = {
  id: "对象编号",
  name: "名称",
  title: "标题",
  status: "当前状态",
  updated_at: "更新时间",
  created_at: "创建时间",
  project_id: "所属项目",
  business_owner: "业务负责人",
  description: "描述说明",
  starts_at: "授权开始时间",
  ends_at: "授权结束时间",
  content: "配置内容",
  daily_tokens: "每日 Token 上限",
  max_concurrent_runs: "最大并发工作数",
  max_runtime_seconds: "最大运行时长(秒)",
  role: "角色权限",
  enabled: "启用状态",
};

// 常见枚举状态的本地化标签与样式
const STATUS_META_MAP: Record<string, { label: string; tone: "ok" | "warn" | "neutral" | "danger" }> = {
  ACTIVE: { label: "已启用", tone: "ok" },
  DRAFT: { label: "草稿", tone: "neutral" },
  INACTIVE: { label: "未启用", tone: "neutral" },
  DISABLED: { label: "已停用", tone: "warn" },
  CLOSED: { label: "已关闭", tone: "neutral" },
  ARCHIVED: { label: "已归档", tone: "neutral" },
  PENDING: { label: "待审核", tone: "warn" },
  RUNNING: { label: "运行中", tone: "ok" },
  COMPLETED: { label: "已完成", tone: "ok" },
  FAILED: { label: "已失败", tone: "danger" },
};

function resolveResourceType(target: string): string {
  const parts = target.split("/").filter(Boolean);
  for (const part of parts) {
    const key = part.toLowerCase();
    if (RESOURCE_TYPE_MAP[key]) {
      return RESOURCE_TYPE_MAP[key];
    }
  }
  return "业务资源";
}

function formatValue(value: unknown): { text: string; isStatus?: boolean; statusTone?: "ok" | "warn" | "neutral" | "danger" } {
  if (value === null || value === undefined) {
    return { text: "无" };
  }
  if (typeof value === "boolean") {
    return { text: value ? "是" : "否" };
  }
  if (typeof value === "number") {
    return { text: String(value) };
  }
  if (typeof value === "string") {
    // 检查是否为已知状态枚举
    const upper = value.toUpperCase();
    if (STATUS_META_MAP[upper]) {
      return {
        text: `${STATUS_META_MAP[upper].label} (${upper})`,
        isStatus: true,
        statusTone: STATUS_META_MAP[upper].tone,
      };
    }
    // 检查是否为 ISO 8601 日期时间字符串
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) {
        const pad = (n: number) => String(n).padStart(2, "0");
        return {
          text: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
        };
      }
    }
    return { text: value };
  }
  if (Array.isArray(value)) {
    return { text: value.length > 0 ? value.map((v) => (typeof v === "object" ? JSON.stringify(v) : String(v))).join("、") : "空列表" };
  }
  if (typeof value === "object") {
    return { text: JSON.stringify(value) };
  }
  return { text: String(value) };
}

function ReviewerBridge() {
  const confirm = useConfirm();

  useEffect(() => {
    const unregister = registerChangeReviewer(
      (review: ChangeReview) =>
        new Promise<boolean>((resolve) => {
          const resourceType = resolveResourceType(review.target);
          const isDelete =
            review.changes.length > 0 &&
            review.changes.every((c) => c.after === null || c.after === undefined);

          // 提取重要标识信息
          const changeMap = new Map(review.changes.map((c) => [c.field, c]));
          const nameValue = changeMap.get("name")?.before ?? changeMap.get("title")?.before;
          const idValue = changeMap.get("id")?.before;
          const displayName = nameValue ? String(nameValue) : idValue ? `#${idValue}` : "";

          if (isDelete) {
            // 删除操作：高危红色警告、结构化信息卡片、明确提示不可逆
            void confirm({
              title: displayName ? `确认删除${resourceType}「${displayName}」` : `确认删除${resourceType}`,
              danger: true,
              confirmText: "确认永久删除",
              cancelText: "取消",
              description: (
                <div className="flex flex-col gap-3.5 pt-1 text-xs">
                  {/* 高危警告横幅 */}
                  <div className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-danger flex items-start gap-2.5">
                    <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                    <div className="flex flex-col gap-0.5 leading-relaxed">
                      <span className="font-semibold text-[13px]">高风险操作不可逆</span>
                      <span className="text-danger/90">
                        确定要永久清理该{resourceType}吗？删除后其包含的历史任务、授权策略与测试成果将全部被清除，无法恢复。
                      </span>
                    </div>
                  </div>

                  {/* 待删除对象的核心属性卡片 */}
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-3 flex flex-col gap-2">
                    <span className="text-[11px] font-semibold text-[var(--text-3)] uppercase tracking-wider">
                      即将删除的{resourceType}信息
                    </span>
                    <div className="grid grid-cols-1 gap-2 pt-1">
                      {review.changes.map((item) => {
                        const label = FIELD_LABEL_MAP[item.field] || item.field;
                        const formatted = formatValue(item.before);
                        return (
                          <div key={item.field} className="flex items-center justify-between gap-3 text-xs border-b border-[var(--border)]/50 pb-1.5 last:border-b-0 last:pb-0">
                            <span className="text-[var(--text-3)] shrink-0">{label}</span>
                            <span className="font-medium text-[var(--text-1)] text-right truncate">
                              {formatted.isStatus ? (
                                <span className="inline-flex items-center gap-1 rounded bg-ok/10 px-1.5 py-0.5 text-[11px] font-medium text-ok">
                                  {formatted.text}
                                </span>
                              ) : (
                                formatted.text
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 安全版本说明 */}
                  <p className="text-[11px] leading-relaxed text-[var(--text-3)] flex items-center gap-1">
                    <Info className="size-3 shrink-0 text-[var(--text-3)]" />
                    已绑定当前安全版本（5 分钟内有效），防止并发篡改与覆盖。
                  </p>
                </div>
              ),
            }).then(resolve);
            return;
          }

          // 常规配置/属性变更操作：展示友好清晰的对比表格
          void confirm({
            title: displayName ? `确认变更${resourceType}「${displayName}」配置` : `确认配置变更`,
            confirmText: "确认更新",
            cancelText: "取消",
            description: (
              <div className="flex flex-col gap-3 pt-1 text-xs">
                <p className="text-[12.5px] leading-relaxed text-[var(--text-2)]">
                  正在修改{resourceType}配置，请核对拟生效的变更差异：
                </p>

                <div className="max-h-[50vh] overflow-auto rounded-lg border border-[var(--border)]">
                  <table className="w-full table-fixed border-collapse text-xs">
                    <thead>
                      <tr className="bg-[var(--bg-elevated)]">
                        <th className="border-b border-[var(--border)] p-2.5 text-left font-semibold text-[var(--text-2)] w-1/3">
                          配置项
                        </th>
                        <th className="border-b border-[var(--border)] p-2.5 text-left font-semibold text-[var(--text-2)] w-1/3">
                          变更前 (当前值)
                        </th>
                        <th className="border-b border-[var(--border)] p-2.5 text-left font-semibold text-[var(--text-2)] w-1/3">
                          变更后 (拟调整)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {review.changes.map((item) => {
                        const label = FIELD_LABEL_MAP[item.field] || item.field;
                        const before = formatValue(item.before);
                        const after = formatValue(item.after);
                        return (
                          <tr key={item.field} className="hover:bg-[var(--hover)] transition-colors">
                            <td className="border-b border-[var(--border)] p-2.5 align-top font-medium text-[var(--text-1)]">
                              {label}
                            </td>
                            <td className="border-b border-[var(--border)] p-2.5 align-top break-all text-[var(--text-3)]">
                              {before.text}
                            </td>
                            <td className="border-b border-[var(--border)] p-2.5 align-top break-all font-medium text-[var(--accent)]">
                              {after.text}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <p className="text-[11px] leading-relaxed text-[var(--text-3)] flex items-center gap-1">
                  <Info className="size-3 shrink-0 text-[var(--text-3)]" />
                  已绑定当前对象安全版本（5 分钟内有效）。如期间被其他人修改，将重新确认。
                </p>
              </div>
            ),
          }).then(resolve);
        })
    );

    return unregister;
  }, [confirm]);

  return null;
}

export default function ConfigurationReview() {
  return <ReviewerBridge />;
}
