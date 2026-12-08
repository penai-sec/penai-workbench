import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import { Button, EmptyState, Modal, Select, StatusPill, toast } from "../../ui";
import { cn } from "../../ui/cn";
import type { BuildJob, GenerationTask } from "./types";

/** 从已验证任务生成 Skill 弹窗。 */
export default function GenerationModal({
  open,
  onClose,
  onCompleted,
}: {
  open: boolean;
  onClose: () => void;
  onCompleted: (skillId?: number | null) => void;
}) {
  const [taskId, setTaskId] = useState<number>();
  const [caseIds, setCaseIds] = useState<number[]>([]);
  const [jobs, setJobs] = useState<BuildJob[]>([]);

  const sourcesQuery = useQuery({
    queryKey: ["skill-generation-sources"],
    enabled: open,
    queryFn: async () =>
      (await api.get<{ items: GenerationTask[] }>("/api/skills/generation-sources")).data.items,
  });
  const tasks = sourcesQuery.data ?? [];
  const task = tasks.find((item) => item.id === taskId);

  const jobsActive = jobs.some((job) => ["QUEUED", "RUNNING"].includes(job.status));
  const jobsQuery = useQuery({
    queryKey: ["skill-build-jobs", jobs.map((job) => job.id).join(",")],
    enabled: open && jobsActive,
    queryFn: async () => {
      const next = await Promise.all(
        jobs.map(async (job) =>
          ["COMPLETED", "FAILED"].includes(job.status)
            ? job
            : (await api.get<BuildJob>(`/api/skill-build-jobs/${job.id}`)).data,
        ),
      );
      setJobs(next);
      if (next.every((job) => ["COMPLETED", "FAILED"].includes(job.status))) {
        const failed = next.filter((job) => job.status === "FAILED");
        if (failed.length) {
          toast.error(`${failed.length} 个 Skill 生成失败,请查看任务结果`);
        } else {
          toast.success(`已生成 ${next.length} 个 DRAFT Skill`);
          onCompleted(next[0]?.result_skill_id);
        }
      }
      return next;
    },
    refetchInterval: 1500,
  });
  void jobsQuery;

  const submitMutation = useMutation({
    mutationFn: () =>
      api.post<{ jobs: BuildJob[] }>("/api/skills/generations", {
        task_id: taskId,
        case_ids: caseIds,
      }),
    onSuccess: ({ data }) => setJobs(data.jobs),
    onError: (error) => toast.error(apiErrorMessage(error, "生成 Skill 失败")),
  });

  useEffect(() => {
    if (open) {
      setTaskId(undefined);
      setCaseIds([]);
      setJobs([]);
    }
  }, [open]);

  const completedCount = jobs.filter((job) =>
    ["COMPLETED", "FAILED"].includes(job.status),
  ).length;

  return (
    <Modal
      open={open}
      onOpenChange={onClose}
      title="从已验证任务生成"
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {jobsActive ? "在后台继续,关闭窗口" : "关闭"}
          </Button>
          {!jobs.length && (
            <Button
              variant="primary"
              disabled={!taskId || caseIds.length === 0 || submitMutation.isPending}
              onClick={() => {
                if (!taskId || caseIds.length === 0) {
                  toast.warning("请选择任务和至少一个已验证案例");
                  return;
                }
                submitMutation.mutate();
              }}
            >
              生成 {caseIds.length || ""} 个 Skill
            </Button>
          )}
        </>
      }
    >
      <div className="mb-4 rounded-md border border-accent/30 bg-accent-soft px-3.5 py-3 text-xs leading-relaxed text-ink-2">
        <span className="font-medium text-ink">一案生成一个 Skill。</span>{" "}
        PenAI 自动装配证据链并生成说明。模型不会写入版本、审核或 PenAI 专有文件。生成可离开等待,完成后自动入库。
      </div>

      <div className="text-xs text-ink-3">终态任务</div>
      <Select.Root
        value={taskId ? String(taskId) : undefined}
        onValueChange={(value) => {
          setTaskId(Number(value));
          setCaseIds([]);
          setJobs([]);
        }}
      >
        <Select.Trigger className="mt-1.5 w-full" aria-label="选择任务">
          <Select.Value placeholder="选择包含已复现案例的任务" />
        </Select.Trigger>
        <Select.Content>
          {tasks.map((item) => (
            <Select.Item key={item.id} value={String(item.id)}>
              #{item.id} {item.name} · {item.cases.length} 个案例
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>

      <div className="mt-4">
        {task ? (
          <div className="flex flex-col divide-y divide-line rounded-md border border-line">
            {task.cases.map((item) => {
              const checked = caseIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 px-3.5 py-3 transition-colors",
                    checked ? "bg-accent-soft" : "hover:bg-hover",
                  )}
                >
                  <input
                    type="checkbox"
                    className="mt-1 size-3.5 accent-[var(--accent)]"
                    checked={checked}
                    onChange={(event) =>
                      setCaseIds((prev) =>
                        event.target.checked
                          ? [...prev, item.id]
                          : prev.filter((id) => id !== item.id),
                      )
                    }
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="text-[13px] text-ink">{item.title}</span>
                      <StatusPill status={item.proof_state} />
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-3">
                      {item.summary || "暂无摘要"}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
          <EmptyState title="先选择一个任务" className="border-0 py-8" dashed={false} />
        )}
      </div>

      {jobs.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs text-ink-3">
            <span>生成进度</span>
            <span className="tabular-nums">
              {completedCount}/{jobs.length}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-hover">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${Math.round((100 * completedCount) / jobs.length)}%` }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {jobs.map((job) => (
              <StatusPill
                key={job.id}
                tone={job.status === "FAILED" ? "fail" : job.status === "COMPLETED" ? "ok" : "run"}
                label={`Case #${job.source_case_id}: ${job.status}`}
              />
            ))}
          </div>
          {jobs
            .filter((job) => job.status === "FAILED")
            .map((job) => (
              <div
                key={job.id}
                className="mt-2 rounded-md border border-danger/30 bg-sev-critical/10 px-3 py-2 text-xs text-danger"
              >
                Case #{job.source_case_id} 生成失败:{job.error || "未返回错误详情"}
              </div>
            ))}
        </div>
      )}
    </Modal>
  );
}
