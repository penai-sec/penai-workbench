import { useState } from "react";
import { Plus, Rocket, Trash2 } from "lucide-react";
import { apiErrorMessage } from "../api/errors";
import {
  kickstartSrcOperation,
  type KickstartCredentialPayload,
  type SrcKickstartResult,
} from "../api/srcOperations";
import { Button, Checkbox, Field, Input, Modal, NativeSelect, Textarea, toast } from "../ui";

export default function SrcKickstartModal({
  open,
  onOpenChange,
  onCompleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted?: (result: SrcKickstartResult) => void;
}) {
  const [projectName, setProjectName] = useState("");
  const [businessOwner, setBusinessOwner] = useState("");
  const [allowedText, setAllowedText] = useState("");
  const [deniedText, setDeniedText] = useState("");
  const [enableMonitor, setEnableMonitor] = useState(true);
  const [monitorInterval, setMonitorInterval] = useState("86400");
  const [tokenStopLoss, setTokenStopLoss] = useState("30000");
  const [launchFoothold, setLaunchFoothold] = useState(false);

  const [creds, setCreds] = useState<KickstartCredentialPayload[]>([]);
  const [trafficFormat, setTrafficFormat] = useState<"har" | "burp_xml">("har");
  const [trafficContent, setTrafficContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const addCredRow = () => {
    setCreds((prev) => [
      ...prev,
      {
        name: `role-${prev.length + 1}`,
        credential_type: "BEARER_TOKEN",
        role: prev.length === 0 ? "user" : "admin",
        tenant_id: "",
        owned_resource_ids: [],
        bearer_token: "",
        session_cookie: "",
      },
    ]);
  };

  const handleSubmit = async () => {
    const allowedTargets = allowedText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!projectName.trim() || allowedTargets.length === 0) {
      toast.error("请填写项目名称并至少输入一条授权 Scope 域名/网段");
      return;
    }
    const deniedTargets = deniedText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    setSubmitting(true);
    try {
      const result = await kickstartSrcOperation({
        project_name: projectName.trim(),
        business_owner: businessOwner.trim() || undefined,
        allowed_targets: allowedTargets,
        denied_targets: deniedTargets,
        enable_monitor: enableMonitor,
        monitor_interval_seconds: Math.max(300, Number(monitorInterval) || 86400),
        token_stop_loss: tokenStopLoss.trim() ? Number(tokenStopLoss) : undefined,
        credentials: creds.filter((c) => c.name.trim()),
        traffic_import: trafficContent.trim()
          ? { format: trafficFormat, content: trafficContent.trim(), run_passive_scan: true }
          : undefined,
        launch_quick_foothold: launchFoothold,
      });
      toast.success(
        `SRC 项目「${result.project_name}」一键开局完成` +
          (result.imported_traffic_count ? `（已导入 ${result.imported_traffic_count} 条流量）` : ""),
      );
      onCompleted?.(result);
      onOpenChange(false);
    } catch (cause) {
      toast.error(apiErrorMessage(cause, "SRC 一键开局失败"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!submitting) onOpenChange(next);
      }}
      title="SRC 一键开局向导"
      size="lg"
      footer={
        <>
          <Button variant="ghost" disabled={submitting} onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button variant="primary" disabled={submitting} onClick={() => void handleSubmit()}>
            <Rocket className="size-3.5" />
            {submitting ? "正在编排初始化…" : "一键启动闭环"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 max-h-[70vh] overflow-y-auto pr-1">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="SRC 项目 / 厂商名称" required>
            <Input
              aria-label="SRC 项目名称"
              placeholder="例如：Acme Group 众测项目"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
            />
          </Field>
          <Field label="业务/安全负责人">
            <Input
              aria-label="业务负责人"
              placeholder="可选：owner / team"
              value={businessOwner}
              onChange={(e) => setBusinessOwner(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="授权资产范围（每行或逗号分隔域名/IP/URL）" required>
            <Textarea
              rows={3}
              aria-label="授权资产范围"
              placeholder={"*.example.com\nhttps://app.example.com"}
              value={allowedText}
              onChange={(e) => setAllowedText(e.target.value)}
            />
          </Field>
          <Field label="排除资产（Out-of-Scope）">
            <Textarea
              rows={3}
              aria-label="排除资产范围"
              placeholder={"logout.example.com\nstatic.example.com"}
              value={deniedText}
              onChange={(e) => setDeniedText(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-sm border border-line bg-canvas p-3 sm:grid-cols-3">
          <label className="flex items-center gap-2 text-xs text-ink">
            <Checkbox
              checked={enableMonitor}
              onCheckedChange={(v) => setEnableMonitor(Boolean(v))}
            />
            开启持续攻击面与回归监测
          </label>
          <Field label="监测周期（秒）">
            <NativeSelect
              aria-label="监测周期"
              value={monitorInterval}
              onChange={(e) => setMonitorInterval(e.target.value)}
            >
              <option value="3600">每小时 (3600s)</option>
              <option value="21600">每 6 小时 (21600s)</option>
              <option value="86400">每天 (86400s)</option>
            </NativeSelect>
          </Field>
          <Field label="单目标 Token 止损阈值">
            <Input
              aria-label="Token 止损阈值"
              type="number"
              min="1000"
              step="5000"
              value={tokenStopLoss}
              onChange={(e) => setTokenStopLoss(e.target.value)}
            />
          </Field>
        </div>

        <div className="space-y-2 rounded-sm border border-line p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink">多角色 / 多租户凭证矩阵预置（可选）</span>
            <Button size="sm" variant="ghost" onClick={addCredRow}>
              <Plus className="size-3.5" />
              添加角色凭证
            </Button>
          </div>
          {creds.map((cred, idx) => (
            <div key={idx} className="grid grid-cols-1 gap-2 rounded-sm bg-canvas p-2 sm:grid-cols-5">
              <Input
                placeholder="凭证别名"
                value={cred.name}
                onChange={(e) => {
                  const next = [...creds];
                  next[idx] = { ...cred, name: e.target.value };
                  setCreds(next);
                }}
              />
              <NativeSelect
                value={cred.role}
                onChange={(e) => {
                  const next = [...creds];
                  next[idx] = { ...cred, role: e.target.value };
                  setCreds(next);
                }}
              >
                <option value="user">普通用户 (user)</option>
                <option value="manager">管理员 (manager)</option>
                <option value="admin">超管 (admin)</option>
              </NativeSelect>
              <Input
                placeholder="租户 ID (可选)"
                value={cred.tenant_id || ""}
                onChange={(e) => {
                  const next = [...creds];
                  next[idx] = { ...cred, tenant_id: e.target.value };
                  setCreds(next);
                }}
              />
              <Input
                placeholder="Bearer Token / Cookie"
                value={cred.bearer_token || ""}
                onChange={(e) => {
                  const next = [...creds];
                  next[idx] = { ...cred, bearer_token: e.target.value };
                  setCreds(next);
                }}
              />
              <Button
                size="sm"
                variant="ghost"
                aria-label={`删除凭证行 ${idx + 1}`}
                onClick={() => setCreds(creds.filter((_, i) => i !== idx))}
              >
                <Trash2 className="size-3.5 text-danger" />
              </Button>
            </div>
          ))}
        </div>

        <div className="space-y-2 rounded-sm border border-line p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink">基线业务流量导入（可选 HAR / Burp XML）</span>
            <NativeSelect
              aria-label="初始流量格式"
              value={trafficFormat}
              onChange={(e) => setTrafficFormat(e.target.value as "har" | "burp_xml")}
            >
              <option value="har">HAR 1.2 (JSON)</option>
              <option value="burp_xml">Burp Suite XML</option>
            </NativeSelect>
          </div>
          <Textarea
            rows={3}
            aria-label="初始 HAR 或 Burp XML 内容"
            placeholder="粘贴 HAR 1.2 JSON 或 Burp Suite XML 导出报文，创建即触发零发包被动脆弱性审计"
            value={trafficContent}
            onChange={(e) => setTrafficContent(e.target.value)}
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-ink">
          <Checkbox
            checked={launchFoothold}
            onCheckedChange={(v) => setLaunchFoothold(Boolean(v))}
          />
          开局后立即派发快速打点首轮扫描（Quick Foothold）
        </label>
      </div>
    </Modal>
  );
}
