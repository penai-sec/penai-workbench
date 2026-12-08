import { StatusPill, Textarea } from "../ui";
import { ScopePolicy } from "../api/types";

interface ScopeTargetEditorProps {
  allowedName?: string;
  deniedName?: string;
  title?: string;
  description?: string;
  disabled?: boolean;
  allowedValue?: string;
  deniedValue?: string;
  onAllowedChange?: (value: string) => void;
  onDeniedChange?: (value: string) => void;
}

interface ScopeTargetEditorProps {
  allowedName?: string;
  deniedName?: string;
  title?: string;
  description?: string;
  disabled?: boolean;
}

export function ScopeTargetEditor({
  title = "网络访问范围",
  description = "每行一个目标。域名默认包含其子域名，也可直接填写完整 URL、IP 或 CIDR。",
  disabled = false,
  allowedValue = "",
  deniedValue = "",
  onAllowedChange,
  onDeniedChange,
}: ScopeTargetEditorProps) {
  return (
    <section className="scope-target-editor">
      <header>
        <b>{title}</b>
        <small>{description}</small>
      </header>
      <div className="scope-target-grid">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--text-2)]">允许访问</span>
          <span className="text-[11.5px] leading-snug text-[var(--text-3)]">例如 example.com、https://api.example.com/v1、10.0.0.0/24；行首加 = 表示仅精确匹配该主机、不含子域</span>
          <Textarea rows={5} disabled={disabled} placeholder={"example.com\nhttps://api.example.com/v1\n10.0.0.0/24"} spellCheck={false} value={allowedValue} onChange={(event) => onAllowedChange?.(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--text-2)]">排除目标(可选)</span>
          <span className="text-[11.5px] leading-snug text-[var(--text-3)]">命中排除项时始终拒绝，适合后台、支付等禁测区域。裸域名默认连子域一起排除；行首加 = 只精确屏蔽该主机、保留其子域(如 =baidu.com)</span>
          <Textarea rows={5} disabled={disabled} placeholder={"admin.example.com\n=baidu.com\nhttps://example.com/payment"} spellCheck={false} value={deniedValue} onChange={(event) => onDeniedChange?.(event.target.value)} />
        </label>
      </div>
    </section>
  );
}

export function ScopeRulesView({ policy }: { policy: ScopePolicy }) {
  const allowed = Array.isArray(policy.rules?.allowed) ? policy.rules.allowed : [];
  const denied = Array.isArray(policy.rules?.denied) ? policy.rules.denied : [];
  return (
    <div className="scope-rules-view">
      <RuleGroup label="允许" rules={allowed} />
      <RuleGroup label="排除" rules={denied} denied />
      <small style={{ display: "block", marginTop: 8, opacity: 0.65 }}>
        标签含义：「含子域」匹配该域名及其全部子域；「仅本主机」只精确匹配该主机、不含子域（对应编辑时行首加 = 的写法，如 =baidu.com）。
      </small>
    </div>
  );
}

const RULE_KIND_LABELS: Record<string, string> = {
  WILDCARD: "全放行",
  DOMAIN_SUFFIX: "含子域",
  DOMAIN_EXACT: "仅本主机",
  IP: "IP",
  CIDR: "网段",
  URL_PREFIX: "URL",
};

function RuleGroup({ label, rules, denied = false }: { label: string; rules: any[]; denied?: boolean }) {
  return (
    <div>
      <b>{label}</b>
      <span>
        {rules.length === 0
          ? <small>无</small>
          : rules.map((rule, index) => (
            <StatusPill key={`${rule.kind}-${rule.value}-${index}`} tone={denied ? "fail" : "run"} label={`${rule.value} · ${RULE_KIND_LABELS[String(rule.kind)] ?? rule.kind}`} pulse={false} />
          ))}
      </span>
    </div>
  );
}

export function splitScopeTargets(value?: string): string[] {
  return (value ?? "")
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

/** 把单个初始目标归一化为 scope 目标（域名/IP/CIDR）。
 *
 * URL 抽取 hostname（去掉 scheme/path/port）；IP、CIDR、裸域名原样保留。只用结构化
 * URL 解析，不做站点特例或文本正则。
 */
export function scopeTargetFromInitial(target: string): string {
  const t = (target ?? "").trim();
  if (!t) return "";
  if (t.includes("/")) {
    // 可能是 URL（带 scheme）或 CIDR。URL 抽 hostname，CIDR 原样。
    if (t.includes("://")) {
      try {
        return new URL(t).hostname;
      } catch {
        return t;
      }
    }
    return t;
  }
  try {
    return new URL(t.includes("://") ? t : `http://${t}`).hostname;
  } catch {
    return t;
  }
}

/** 从初始目标列表自动提取 scope 允许目标（域名/IP/CIDR），去重后返回多行文本。 */
export function extractScopeTargetsFromInitial(targets?: string): string {
  const seen: string[] = [];
  for (const item of splitScopeTargets(targets)) {
    const value = scopeTargetFromInitial(item);
    if (value && !seen.includes(value)) {
      seen.push(value);
    }
  }
  return seen.join("\n");
}

export function policyTargetsAsText(policy: ScopePolicy | undefined, group: "allowed" | "denied"): string {
  const rules = policy?.rules?.[group];
  if (!Array.isArray(rules)) return "";
  return rules
    .map((rule) => {
      const value = String(rule.value ?? "");
      if (!value) return "";
      // 精确主机规则回显时带上 = 前缀，保证再次编辑保存不会退化成后缀匹配。
      return String(rule.kind) === "DOMAIN_EXACT" ? `=${value}` : value;
    })
    .filter(Boolean)
    .join("\n");
}

export function policyFitsSimpleEditor(policy: ScopePolicy | undefined): boolean {
  if (!policy) return true;
  const simpleKinds = new Set(["DOMAIN_SUFFIX", "DOMAIN_EXACT", "IP", "CIDR", "URL_PREFIX"]);
  const allowed = Array.isArray(policy.rules?.allowed) ? policy.rules.allowed : [];
  const denied = Array.isArray(policy.rules?.denied) ? policy.rules.denied : [];
  const rules = [...allowed, ...denied];
  return rules.every((rule: any) => (
    simpleKinds.has(String(rule.kind))
    && !rule.ports
    && !rule.schemes
  ));
}
