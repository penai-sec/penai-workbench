import { useState, type ReactNode } from "react";
import { useMutation, type UseQueryResult } from "@tanstack/react-query";
import { CloudDownload, RotateCw } from "lucide-react";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import {
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Modal,
  SafeMarkdown,
  SkeletonText,
  StatusPill,
  TBody,
  TD,
  TH,
  THead,
  Table,
  Tabs,
  Tooltip,
  TR,
  toast,
  useConfirm,
} from "../../ui";
import { fmtTime } from "../../ui/format";
import {
  skillPill,
  validationPill,
  type Activation,
  type Evaluation,
  type Revision,
  type Skill,
  type SkillDetail,
} from "./types";

function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[11.5px] text-ink-2">{children}</span>;
}

/** Skill 详情抽屉：展示概览、不可变版本与结构化评测结果、以及任务激活归因证据。 */
export default function SkillDrawer({
  selected,
  detailQuery,
  onClose,
  onRefresh,
  onDisable,
  onArchive,
  onEdit,
  onDelete,
}: {
  selected?: Skill;
  detailQuery: UseQueryResult<{
    detail: SkillDetail;
    evaluations: Evaluation[];
    activations: Activation[];
  }>;
  onClose: () => void;
  onRefresh: () => void;
  onDisable: (skill: Skill) => void;
  onArchive: (skill: Skill) => void;
  onEdit: (skill: SkillDetail | Skill) => void;
  onDelete: (skill: Skill) => void;
}) {
  const confirm = useConfirm();
  const [diff, setDiff] = useState("");
  const detail = detailQuery.data?.detail;
  const evaluations = detailQuery.data?.evaluations ?? [];
  const activations = detailQuery.data?.activations ?? [];
  const skill = detail || selected;

  const publishMutation = useMutation({
    mutationFn: ({ revision, acknowledgeWarnings }: { revision: Revision; acknowledgeWarnings: boolean }) =>
      api.post(`/api/skills/${skill!.id}/revisions/${revision.id}/publish`, {
        acknowledge_warnings: acknowledgeWarnings,
      }),
    onSuccess: (_data, variables) => {
      toast.success(
        skill?.active_revision_id === variables.revision.id
          ? "版本已重新发布"
          : `v${variables.revision.version} 已成为当前版本`,
      );
      onRefresh();
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, "发布失败"));
    },
  });

  const handlePublish = (revision: Revision) => {
    const hasWarnings =
      revision.validation_status?.toUpperCase() === "PASSED_WITH_WARNINGS" ||
      (revision.validation_report?.warnings?.length ?? 0) > 0;
    if (!hasWarnings) {
      publishMutation.mutate({ revision, acknowledgeWarnings: false });
      return;
    }
    const warningList = (revision.validation_report?.warnings ?? [])
      .map((w) => w.message)
      .filter(Boolean);
    void confirm({
      title: `v${revision.version} 存在非阻断告警`,
      description:
        warningList.length > 0
          ? `告警详情：${warningList.join("；")}。确认后可发布;这不会绕过 PolicyGate、能力白名单或高风险审批。`
          : "确认后可发布;这不会绕过 PolicyGate、能力白名单或高风险审批。",
      confirmText: "确认并发布",
    }).then((ok) => {
      if (ok) publishMutation.mutate({ revision, acknowledgeWarnings: true });
    });
  };

  const downloadMutation = useMutation({
    mutationFn: async (revision: Revision) => {
      if (!skill) return;
      const response = await api.get(
        `/api/skills/${skill.id}/revisions/${revision.id}/download`,
        { responseType: "blob" },
      );
      const url = URL.createObjectURL(response.data);
      try {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${skill.name}-v${revision.version}.zip`;
        anchor.click();
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    onError: (error) => toast.error(apiErrorMessage(error, "下载 Skill 包失败")),
  });

  const diffMutation = useMutation({
    mutationFn: async ({ revision, against }: { revision: Revision; against: number }) => {
      const { data } = await api.get<{ markdown_diff: string }>(
        `/api/skills/${skill!.id}/revisions/${revision.id}/diff`,
        { params: { against } },
      );
      return data.markdown_diff || "SKILL.md 没有文本差异";
    },
    onSuccess: (diffText) => setDiff(diffText),
    onError: (error) => toast.error(apiErrorMessage(error, "获取版本差异失败")),
  });

  const reevaluateMutation = useMutation({
    mutationFn: (revision: Revision) =>
      api.post(`/api/skills/${skill!.id}/revisions/${revision.id}/evaluate`),
    onSuccess: () => {
      toast.success("评测已完成");
      onRefresh();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "触发重新评测失败")),
  });

  const overviewRevision =
    detail?.revisions.find((item) => item.id === detail.active_revision_id) ||
    detail?.revisions[0];

  const versionByRevisionId = new Map(
    (detail?.revisions ?? []).map((rev) => [rev.id, rev.version]),
  );

  return (
    <Drawer
      open={Boolean(selected)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width={1000}
      title={
        skill ? (
          <span className="flex items-center gap-2.5">
            <span className="text-ink">{skill.name}</span>
            {skillPill(skill.status)}
            {skill.active_version ? (
              <StatusPill tone="run" label={`CURRENT v${skill.active_version}`} pulse={false} />
            ) : null}
          </span>
        ) : (
          "Skill"
        )
      }
      footer={
        skill && (
          <div className="flex w-full items-center justify-between">
            <Button variant="danger" onClick={() => onDelete(skill)}>
              删除 Skill
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => onDisable(skill)}>
                {skill.status === "DISABLED" ? "已禁用" : "禁用"}
              </Button>
              <Button variant="ghost" onClick={() => onArchive(skill)}>
                归档
              </Button>
              <Button variant="primary" onClick={() => onEdit(detail || skill)}>
                编辑 Skill
              </Button>
            </div>
          </div>
        )
      }
    >
      {detailQuery.isPending && <SkeletonText lines={10} />}
      {detailQuery.isError && (
        <ErrorState message="Skill 详情加载失败" onRetry={() => detailQuery.refetch()} />
      )}
      {detail && (
        <Tabs.Root defaultValue="overview">
          <Tabs.List>
            <Tabs.Trigger value="overview">概览</Tabs.Trigger>
            <Tabs.Trigger value="versions">版本与评测 ({detail.revisions.length})</Tabs.Trigger>
            <Tabs.Trigger value="effects">激活与效果 ({activations.length})</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="overview" className="pt-4">
            <dl className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
              {[
                ["描述", detail.description],
                ["标准名称", detail.name],
                ["文件数", String(detail.files.length)],
                ["当前版本", detail.active_version ? `v${detail.active_version}` : "未发布"],
                [
                  "Bundle hash",
                  overviewRevision ? `${overviewRevision.bundle_hash.slice(0, 18)}…` : "—",
                ],
              ].map(([label, value]) => (
                <div key={label} className="flex gap-2 border-b border-line py-1.5">
                  <dt className="w-20 shrink-0 text-ink-3">{label}</dt>
                  <dd className="min-w-0 flex-1 break-all text-ink-2">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,2.2fr)_minmax(220px,0.8fr)]">
              <SafeMarkdown className="min-w-0 text-[13px] leading-relaxed text-ink-2">
                {detail.instructions}
              </SafeMarkdown>
              <aside className="flex flex-col gap-4">
                <div>
                  <h3 className="mb-2 text-[13px] font-medium text-ink">文件树</h3>
                  <div className="rounded-md border border-line">
                    {detail.files.map((file) => (
                      <div
                        key={file.path}
                        className="flex items-center justify-between gap-3 border-b border-line px-3 py-1.5 text-xs last:border-0"
                      >
                        <span className="min-w-0 truncate font-mono text-[11px] text-ink-2">
                          {file.path}
                        </span>
                        <span className="shrink-0 text-ink-3 tabular-nums">{file.size} B</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="mb-2 text-[13px] font-medium text-ink">标准 manifest</h3>
                  <pre className="max-h-64 overflow-auto rounded-md border border-line bg-log p-3 font-mono text-[11px] leading-relaxed text-ink-2">
                    {JSON.stringify(overviewRevision?.manifest || {}, null, 2)}
                  </pre>
                </div>
              </aside>
            </div>
          </Tabs.Content>

          <Tabs.Content value="versions" className="pt-4">
            <div className="mb-3.5 rounded-md border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-xs text-ink-2">
              Revision 不可变;发布任意旧版本即可回滚。阻断项不会被人工确认绕过。
            </div>
            <Table>
              <THead>
                <TR>
                  <TH className="w-24">版本</TH>
                  <TH className="w-28">来源</TH>
                  <TH className="w-32">检查</TH>
                  <TH className="w-40">创建时间</TH>
                  <TH>操作</TH>
                </TR>
              </THead>
              <TBody>
                {detail.revisions.map((revision, index) => {
                  const prevRev = detail.revisions[index + 1];
                  return (
                    <TR key={revision.id}>
                      <TD>
                        <span className="flex items-center gap-2 font-mono text-[11.5px] text-ink-2">
                          v{revision.version}
                        </span>
                        {detail.active_revision_id === revision.id && (
                          <StatusPill tone="run" label="CURRENT" pulse={false} />
                        )}
                      </TD>
                      <TD>
                        <span className="rounded-full bg-hover px-2 py-0.5 text-[11px] text-ink-2">
                          {revision.source_type}
                        </span>
                      </TD>
                      <TD>
                        <Tooltip
                          content={
                            (revision.validation_report?.warnings || [])
                              .map((w) => w.message)
                              .filter(Boolean)
                              .join(";") || undefined
                          }
                        >
                          <span>{validationPill(revision.validation_status)}</span>
                        </Tooltip>
                      </TD>
                      <TD className="text-xs tabular-nums text-ink-3">
                        {fmtTime(revision.created_at)}
                      </TD>
                      <TD>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={
                              detail.active_revision_id === revision.id || publishMutation.isPending
                            }
                            onClick={() => handlePublish(revision)}
                          >
                            {revision.version < (detail.active_version || 0) ? "回滚到此版本" : "发布"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={downloadMutation.isPending}
                            onClick={() => downloadMutation.mutate(revision)}
                          >
                            <CloudDownload />
                            下载
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={reevaluateMutation.isPending}
                            onClick={() => reevaluateMutation.mutate(revision)}
                          >
                            <RotateCw className={reevaluateMutation.isPending ? "animate-spin" : undefined} />
                            重评
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={!prevRev || diffMutation.isPending}
                            onClick={() =>
                              prevRev && diffMutation.mutate({ revision, against: prevRev.id })
                            }
                          >
                            差异
                          </Button>
                        </div>
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>

            <div className="mt-5">
              <h3 className="mb-2 text-[13px] font-medium text-ink">
                评测记录 ({evaluations.length})
              </h3>
              {evaluations.length === 0 ? (
                <EmptyState title="暂无评测记录" description="点击版本行的「重评」可触发评测。" dashed={false} />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH className="w-24">版本</TH>
                      <TH>评测器</TH>
                      <TH className="w-28">状态</TH>
                      <TH className="w-20 text-right">得分</TH>
                      <TH className="w-20 text-right">检查项</TH>
                      <TH className="w-40">完成时间</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {evaluations.map((ev) => {
                      const ver = versionByRevisionId.get(ev.revision_id);
                      return (
                        <TR key={ev.id}>
                          <TD>
                            <Mono>{ver != null ? `v${ver}` : `#${ev.revision_id}`}</Mono>
                          </TD>
                          <TD className="font-mono text-xs text-ink-2">{ev.evaluator_type}</TD>
                          <TD>{validationPill(ev.status)}</TD>
                          <TD className="text-right tabular-nums text-ink-2">
                            {ev.score != null ? ev.score : "—"}
                          </TD>
                          <TD className="text-right tabular-nums text-ink-3">
                            {Array.isArray(ev.checks) ? ev.checks.length : 0}
                          </TD>
                          <TD className="text-xs tabular-nums text-ink-3">
                            {fmtTime(ev.completed_at)}
                          </TD>
                        </TR>
                      );
                    })}
                  </TBody>
                </Table>
              )}
            </div>
          </Tabs.Content>

          <Tabs.Content value="effects" className="pt-4">
            <div className="mb-3.5 rounded-md border border-warn/30 bg-warn/10 px-3.5 py-2.5 text-xs text-ink-2">
              这里展示关联贡献证据,不宣称 Skill 与漏洞成功之间存在严格因果关系。
            </div>
            {activations.length === 0 ? (
              <EmptyState title="该 Skill 尚未被 Agent 加载" dashed={false} />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH className="w-20">Task</TH>
                    <TH className="w-20">Agent</TH>
                    <TH className="w-28">固定 Revision</TH>
                    <TH className="w-20 text-right">加载次数</TH>
                    <TH className="w-32">关联结果</TH>
                    <TH>最近加载</TH>
                  </TR>
                </THead>
                <TBody>
                  {activations.map((activation) => (
                    <TR key={activation.id}>
                      <TD><Mono>#{activation.task_id}</Mono></TD>
                      <TD><Mono>#{activation.agent_id}</Mono></TD>
                      <TD><Mono>#{activation.revision_id}</Mono></TD>
                      <TD className="text-right tabular-nums text-ink-2">
                        {activation.load_count}
                      </TD>
                      <TD><StatusPill status={activation.outcome} /></TD>
                      <TD className="text-xs tabular-nums text-ink-3">
                        {fmtTime(activation.last_loaded_at)}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Tabs.Content>
        </Tabs.Root>
      )}

      <Modal
        open={Boolean(diff)}
        onOpenChange={(open) => {
          if (!open) setDiff("");
        }}
        title="SKILL.md 版本差异"
        size="xl"
        footer={<Button variant="secondary" onClick={() => setDiff("")}>关闭</Button>}
      >
        <pre className="max-h-[65vh] overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-ink-2">
          {diff}
        </pre>
      </Modal>
    </Drawer>
  );
}
