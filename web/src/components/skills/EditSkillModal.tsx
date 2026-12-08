import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import { Button, Field, Input, Modal, SafeMarkdown, SkeletonText, Textarea, toast, useOptionalConfirm } from "../../ui";
import { cn } from "../../ui/cn";
import type { Skill, SkillDetail } from "./types";

/** 编辑 Skill 弹窗：禁用聚焦重刷保护本地草稿，支持未保存退出确认与 Markdown 实时预览。 */
export default function EditSkillModal({
  skill,
  open,
  onClose,
  onSaved,
}: {
  skill?: SkillDetail | Skill | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const confirm = useOptionalConfirm();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [mode, setMode] = useState<"form" | "markdown">("form");
  const [markdown, setMarkdown] = useState("");
  const [preview, setPreview] = useState(false);
  const [baseline, setBaseline] = useState({
    name: "",
    description: "",
    instructions: "",
    markdown: "",
  });

  const detailQuery = useQuery({
    queryKey: ["skill-detail-edit", skill?.id],
    enabled: open && Boolean(skill?.id),
    refetchOnWindowFocus: false,
    queryFn: async () => (await api.get<SkillDetail>(`/api/skills/${skill!.id}`)).data,
  });

  useEffect(() => {
    if (!open || !skill) return;
    const detail = detailQuery.data || ("instructions" in skill ? (skill as SkillDetail) : null);
    const nextName = skill.name ?? "";
    const nextDescription = skill.description ?? "";
    const nextInstructions = detail?.instructions ?? "";
    const nextMarkdown = detail?.skill_markdown ?? "";
    setName(nextName);
    setDescription(nextDescription);
    setInstructions(nextInstructions);
    setMarkdown(nextMarkdown);
    setBaseline({
      name: nextName,
      description: nextDescription,
      instructions: nextInstructions,
      markdown: nextMarkdown,
    });
    setPreview(false);
  }, [open, skill, detailQuery.data]);

  const isDirty = useMemo(() => {
    if (!open || !skill || detailQuery.isPending) return false;
    if (mode === "markdown") {
      return markdown !== baseline.markdown;
    }
    return (
      name !== baseline.name ||
      description !== baseline.description ||
      instructions !== baseline.instructions
    );
  }, [open, skill, detailQuery.isPending, mode, name, description, instructions, markdown, baseline]);

  const handleCloseAttempt = useCallback(async () => {
    if (isDirty && confirm) {
      const ok = await confirm({
        title: "放弃未保存的 Skill 修改？",
        description: "关闭弹窗将丢弃当前编辑内容。",
        confirmText: "放弃修改并关闭",
        danger: true,
      });
      if (!ok) return;
    }
    onClose();
  }, [isDirty, confirm, onClose]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!skill) return;
      const payload: Record<string, string> = {};
      if (mode === "markdown") {
        if (!markdown.trim()) throw new Error("SKILL.md 内容不能为空");
        payload.skill_markdown = markdown;
      } else {
        if (!name.trim()) throw new Error("Skill 名称不能为空");
        payload.name = name.trim();
        payload.description = description.trim();
        payload.instructions = instructions;
      }
      return (await api.patch(`/api/skills/${skill.id}`, payload)).data;
    },
    onSuccess: () => {
      toast.success("Skill 已保存，新版本已自动生效");
      onSaved();
      onClose();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "保存失败")),
  });

  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        if (!v) void handleCloseAttempt();
      }}
      title={skill ? `编辑 Skill · ${skill.name}` : "编辑 Skill"}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => void handleCloseAttempt()}>取消</Button>
          <Button
            variant="primary"
            disabled={saveMutation.isPending || detailQuery.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending ? "保存中…" : "保存修改"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-1 gap-1 rounded-sm border border-line bg-canvas p-1">
            <button
              type="button"
              aria-pressed={mode === "form"}
              onClick={() => setMode("form")}
              className={cn(
                "flex-1 cursor-pointer rounded-[7px] px-3 py-1.5 text-center text-xs transition-colors",
                mode === "form" ? "bg-accent-soft font-medium text-accent" : "text-ink-2 hover:text-ink",
              )}
            >
              结构化表单
            </button>
            <button
              type="button"
              aria-pressed={mode === "markdown"}
              onClick={() => setMode("markdown")}
              className={cn(
                "flex-1 cursor-pointer rounded-[7px] px-3 py-1.5 text-center text-xs transition-colors",
                mode === "markdown" ? "bg-accent-soft font-medium text-accent" : "text-ink-2 hover:text-ink",
              )}
            >
              完整 SKILL.md
            </button>
          </div>
          <Button
            size="sm"
            variant={preview ? "primary" : "secondary"}
            onClick={() => setPreview((v) => !v)}
          >
            {preview ? "返回编辑" : "Markdown 预览"}
          </Button>
        </div>

        {detailQuery.isPending ? (
          <SkeletonText lines={8} />
        ) : preview ? (
          <div className="max-h-[55vh] overflow-y-auto rounded-md border border-line bg-surface p-4">
            <SafeMarkdown className="text-[13px] leading-relaxed text-ink-2">
              {mode === "markdown" ? markdown : instructions}
            </SafeMarkdown>
          </div>
        ) : mode === "form" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Skill 标准名称" required hint="小写字母、数字与短横线">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. web-vuln-audit"
                />
              </Field>
              <Field label="Skill 描述" required hint="用于任务理解与工具渐进召回">
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. 审计授权目标的输入校验与潜在漏洞"
                />
              </Field>
            </div>
            <Field label="详细使用说明 (Instructions)" required hint="遵循标准 Markdown，定义 Agent 执行流程与判定标准">
              <Textarea
                className="font-mono text-xs leading-relaxed"
                rows={12}
                spellCheck={false}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="# 工作流程与使用指南..."
              />
            </Field>
          </>
        ) : (
          <Field label="完整 SKILL.md (含 frontmatter)" required hint="包含 YAML frontmatter 与说明正文">
            <Textarea
              className="font-mono text-xs leading-relaxed"
              rows={16}
              spellCheck={false}
              value={markdown}
              onChange={(e) => setMarkdown(e.target.value)}
            />
          </Field>
        )}
      </div>
    </Modal>
  );
}
