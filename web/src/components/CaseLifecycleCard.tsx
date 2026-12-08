import { useEffect, useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { apiErrorMessage } from "../api/errors";
import { REMEDIATION_STATES, retestSecurityCase, updateCaseLifecycle } from "../api/srcOperations";
import type { Vulnerability } from "../api/types";
import { Button, Field, Input, NativeSelect, StatusPill, fmtTime, toast } from "../ui";

const REMEDIATION_TONES: Record<string, "ok" | "wait" | "fail" | "run" | "idle"> = {
  VERIFIED_FIXED: "ok",
  FIXED: "run",
  RETESTING: "run",
  REOPENED: "fail",
  IN_FIX: "wait",
  TRIAGED: "wait",
  SUBMITTED: "idle",
  WONT_FIX: "idle",
  NEW: "idle",
};

export function remediationStateLabel(state?: string | null): string {
  const hit = REMEDIATION_STATES.find((s) => s.value === state);
  return hit ? hit.label : state || "新发现";
}

export default function CaseLifecycleCard({
  detail,
  onUpdated,
}: {
  detail: Vulnerability;
  onUpdated?: () => void;
}) {
  const caseId = detail.security_case_id;
  const [remediationState, setRemediationState] = useState(detail.remediation_state || "NEW");
  const [externalTicketId, setExternalTicketId] = useState(detail.external_ticket_id || "");
  const [bountyAmount, setBountyAmount] = useState(
    detail.bounty_amount !== undefined && detail.bounty_amount !== null ? String(detail.bounty_amount) : "",
  );
  const [bountyCurrency, setBountyCurrency] = useState(detail.bounty_currency || "USD");
  const [cweId, setCweId] = useState(detail.cwe_id || "");
  const [cvssVector, setCvssVector] = useState(detail.cvss_vector || "");
  const [cvssScore, setCvssScore] = useState<number | null>(detail.cvss_score ?? null);
  const [saving, setSaving] = useState(false);
  const [retesting, setRetesting] = useState(false);
  const [retestBanner, setRetestBanner] = useState<string | null>(null);

  useEffect(() => {
    setRemediationState(detail.remediation_state || "NEW");
    setExternalTicketId(detail.external_ticket_id || "");
    setBountyAmount(
      detail.bounty_amount !== undefined && detail.bounty_amount !== null ? String(detail.bounty_amount) : "",
    );
    setBountyCurrency(detail.bounty_currency || "USD");
    setCweId(detail.cwe_id || "");
    setCvssVector(detail.cvss_vector || "");
    setCvssScore(detail.cvss_score ?? null);
  }, [
    caseId,
    detail.remediation_state,
    detail.external_ticket_id,
    detail.bounty_amount,
    detail.bounty_currency,
    detail.cwe_id,
    detail.cvss_vector,
    detail.cvss_score,
  ]);

  if (!caseId) return null;

  const saveLifecycle = async () => {
    setSaving(true);
    try {
      const parsedBounty = bountyAmount.trim() ? Number(bountyAmount.trim()) : undefined;
      const out = await updateCaseLifecycle(caseId, {
        remediation_state: remediationState,
        external_ticket_id: externalTicketId.trim(),
        bounty_amount: Number.isFinite(parsedBounty) ? parsedBounty : undefined,
        bounty_currency: bountyCurrency.trim() || "USD",
        cwe_id: cweId.trim() || undefined,
        cvss_vector: cvssVector.trim() || undefined,
      });
      setRemediationState(out.remediation_state || remediationState);
      if (out.cvss_score !== undefined) setCvssScore(out.cvss_score);
      toast.success("漏洞生命周期与定级信息已保存");
      onUpdated?.();
    } catch (cause) {
      toast.error(apiErrorMessage(cause, "生命周期更新失败"));
    } finally {
      setSaving(false);
    }
  };

  const triggerRetest = async () => {
    setRetesting(true);
    setRetestBanner(null);
    try {
      const res = await retestSecurityCase(
        caseId,
        detail.location
          ? {
              method: detail.method || "GET",
              url: detail.location,
            }
          : undefined,
      );
      setRemediationState(res.remediation_state);
      const resultText = res.still_vulnerable
        ? `仍可复现（状态=${res.retest_status}），已自动重开为 REOPENED：${res.reason}`
        : `复测已修复（状态=${res.retest_status}），已闭合为 VERIFIED_FIXED：${res.reason}`;
      setRetestBanner(resultText);
      if (res.still_vulnerable) {
        toast.warning(resultText);
      } else {
        toast.success(resultText);
      }
      onUpdated?.();
    } catch (cause) {
      toast.error(apiErrorMessage(cause, "在线复测请求失败"));
    } finally {
      setRetesting(false);
    }
  };

  return (
    <div className="vd-aside-card space-y-3" data-testid="case-lifecycle-card">
      <div className="flex items-center justify-between gap-2">
        <p className="vd-aside-label mb-0">整改进度与复测</p>
        <StatusPill
          tone={REMEDIATION_TONES[remediationState] ?? "idle"}
          label={remediationStateLabel(remediationState)}
          pulse={false}
        />
      </div>

      {(cvssScore !== null || detail.sla_due_at) && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
          {cvssScore !== null && (
            <span className="rounded-sm bg-elevated px-2 py-0.5 font-mono font-semibold text-ink">
              CVSS {cvssScore.toFixed(1)}
            </span>
          )}
          {detail.sla_due_at && (
            <span className="text-ink-3">SLA 截止: {fmtTime(detail.sla_due_at)}</span>
          )}
        </div>
      )}

      <Field label="整改状态">
        <NativeSelect
          aria-label="整改状态"
          value={remediationState}
          onChange={(e) => setRemediationState(e.target.value)}
        >
          {REMEDIATION_STATES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label} ({s.value})
            </option>
          ))}
        </NativeSelect>
      </Field>

      <Field label="手工单号备注">
        <Input
          aria-label="外部单号备注"
          placeholder="如 SEC-2041 / 平台提交编号"
          value={externalTicketId}
          onChange={(e) => setExternalTicketId(e.target.value)}
        />
      </Field>

      <div className="grid grid-cols-2 gap-2">
        <Field label="赏金">
          <Input
            aria-label="赏金金额"
            type="number"
            min="0"
            step="50"
            placeholder="0"
            value={bountyAmount}
            onChange={(e) => setBountyAmount(e.target.value)}
          />
        </Field>
        <Field label="币种">
          <Input
            aria-label="赏金币种"
            value={bountyCurrency}
            onChange={(e) => setBountyCurrency(e.target.value)}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Field label="CWE 编号">
          <Input
            aria-label="CWE 编号"
            placeholder="CWE-89"
            value={cweId}
            onChange={(e) => setCweId(e.target.value)}
          />
        </Field>
        <Field label="CVSS 3.1 向量">
          <Input
            aria-label="CVSS 3.1 向量"
            placeholder="CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N"
            value={cvssVector}
            onChange={(e) => setCvssVector(e.target.value)}
          />
        </Field>
      </div>

      <div className="flex flex-col gap-2 pt-1">
        <Button size="sm" variant="primary" disabled={saving} onClick={() => void saveLifecycle()}>
          <ShieldCheck className="size-3.5" />
          {saving ? "保存中…" : "保存生命周期记录"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={retesting}
          onClick={() => void triggerRetest()}
        >
          <RefreshCw className={`size-3.5 ${retesting ? "animate-spin" : ""}`} />
          {retesting ? "复测执行中…" : "一键在线修复复测"}
        </Button>
      </div>

      {(retestBanner || detail.last_retest?.checked_at) && (
        <div className="rounded-sm border border-line bg-canvas p-2.5 text-xs leading-relaxed text-ink-2">
          {retestBanner || (
            <>
              <p className="font-medium text-ink">
                最近自动复测 ({fmtTime(detail.last_retest?.checked_at)})
              </p>
              <p>
                状态码: {detail.last_retest?.retest_status ?? "—"} ·{" "}
                {detail.last_retest?.still_vulnerable ? "仍存在风险" : "验证已修复"}
              </p>
              {detail.last_retest?.reason && <p className="text-ink-3">{detail.last_retest.reason}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
