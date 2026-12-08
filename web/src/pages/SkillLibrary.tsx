import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Pencil,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import api from "../api/client";
import { apiErrorMessage } from "../api/errors";
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  MetricStrip,
  PageHeader,
  Pager,
  RowAction,
  Skeleton,
  TBody,
  TD,
  TH,
  THead,
  Table,
  TR,
  toast,
  useConfirm,
  type ConfirmOptions,
} from "../ui";
import { cn } from "../ui/cn";
import { fmtTime } from "../ui/format";
import EditSkillModal from "../components/skills/EditSkillModal";
import GenerationModal from "../components/skills/GenerationModal";
import ImportModal from "../components/skills/ImportModal";
import SkillDrawer from "../components/skills/SkillDrawer";
import {
  skillPill,
  type Activation,
  type Evaluation,
  type Skill,
  type SkillDetail,
} from "../components/skills/types";

const PAGE_SIZE = 20;

export default function SkillLibraryPage() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Skill>();
  const [editingSkill, setEditingSkill] = useState<SkillDetail | Skill | null>(null);
  const [generationOpen, setGenerationOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    const trimmed = search.trim();
    if (!trimmed) {
      setDebouncedSearch("");
      return;
    }
    const timer = window.setTimeout(() => setDebouncedSearch(trimmed), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const listQuery = useQuery({
    queryKey: ["skills", { q: debouncedSearch, status, page }],
    queryFn: async () =>
      (
        await api.get<{ items: Skill[]; total: number }>("/api/skills", {
          params: {
            q: debouncedSearch || undefined,
            status: status === "ALL" ? undefined : status,
            limit: PAGE_SIZE,
            offset: (page - 1) * PAGE_SIZE,
          },
        })
      ).data,
    placeholderData: keepPreviousData,
  });
  const items = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;

  const detailQuery = useQuery({
    queryKey: ["skill-detail", selected?.id],
    enabled: selected != null,
    queryFn: async () => {
      const [detail, evaluations, activations] = await Promise.all([
        api.get<SkillDetail>(`/api/skills/${selected!.id}`),
        api.get<Evaluation[]>(`/api/skills/${selected!.id}/evaluations`),
        api.get<Activation[]>(`/api/skills/${selected!.id}/activations`),
      ]);
      return {
        detail: detail.data,
        evaluations: evaluations.data,
        activations: activations.data,
      };
    },
  });

  const refreshAll = () => {
    void listQuery.refetch();
    if (selected) queryClient.invalidateQueries({ queryKey: ["skill-detail", selected.id] });
  };

  const setStatusMutation = useMutation({
    mutationFn: ({ skill, action }: { skill: Skill; action: "disable" | "archive" }) =>
      api.post(`/api/skills/${skill.id}/${action}`),
    onSuccess: () => {
      toast.success("已更新");
      setSelected(undefined);
      refreshAll();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "操作失败")),
  });

  const askSetStatus = (skill: Skill, action: "disable" | "archive") => {
    const label = action === "disable" ? "禁用" : "归档";
    void confirm({
      title: `${label} ${skill.name}?`,
      description:
        action === "disable"
          ? "禁用后不会再被新任务召回,已经固定版本的激活记录不受影响。"
          : "归档只会隐藏 Skill,版本、评测和效果审计都会保留。",
      confirmText: label,
      danger: action === "archive",
    }).then((ok) => {
      if (ok) setStatusMutation.mutate({ skill, action });
    });
  };

  const deleteMutation = useMutation({
    mutationFn: (skill: Skill) => api.delete(`/api/skills/${skill.id}`),
    onSuccess: () => {
      toast.success("Skill 已删除");
      setSelected(undefined);
      refreshAll();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "删除失败")),
  });

  const deleteConfirm = (skill: Skill): ConfirmOptions => ({
    title: `删除 Skill「${skill.name}」?`,
    description: "将一并删除该 Skill 的所有历史版本、评测记录和本地文件。此操作不可撤销。",
    confirmText: "删除",
    danger: true,
  });

  const askDelete = (skill: Skill) => {
    void confirm(deleteConfirm(skill)).then((ok) => {
      if (ok) deleteMutation.mutate(skill);
    });
  };

  const activeCount = items.filter((item) => item.status === "ACTIVE").length;
  const draftCount = items.filter((item) => item.status === "DRAFT").length;
  const activationCount = items.reduce((sum, item) => sum + item.activation_count, 0);
  const provenCount = items.reduce((sum, item) => sum + item.proven_activation_count, 0);

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5">
      <PageHeader
        title="Skill 库"
        description="管理可复用的实战 Skill"
        filters={
          <>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" />
              <Input
                className="w-full pl-8"
                placeholder="搜索名称或描述…"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                aria-label="搜索 Skill"
              />
            </div>
            <div className="flex flex-wrap items-center gap-0.5 rounded-sm border border-line bg-surface p-0.5">
              {[
                { key: "ALL", label: "全部" },
                { key: "ACTIVE", label: "已启用" },
                { key: "DRAFT", label: "草稿" },
                { key: "DISABLED", label: "已禁用" },
                { key: "ARCHIVED", label: "已归档" },
              ].map((option) => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={status === option.key}
                  onClick={() => {
                    setStatus(option.key);
                    setPage(1);
                  }}
                  className={cn(
                    "cursor-pointer rounded-[7px] px-2.5 py-1.5 text-xs transition-colors",
                    status === option.key ? "bg-accent-soft font-medium text-accent" : "text-ink-2 hover:text-ink",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <IconButton label="刷新" onClick={() => listQuery.refetch()}>
              <RotateCw className={listQuery.isFetching ? "size-4 animate-spin" : "size-4"} />
            </IconButton>
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={() => setGenerationOpen(true)}>
              <CheckCircle2 />
              生成 Skill
            </Button>
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload />
              导入 Skill
            </Button>
          </div>
        }
      />

      <MetricStrip
        columns="grid-cols-2 md:grid-cols-4"
        items={[
          { label: "Skill 总数", value: total, hint: `当前页 ${draftCount} 个待发布`, tone: "accent" },
          { label: "本页已启用", value: activeCount, hint: "基于当前筛选页统计", tone: "ok" },
          { label: "本页调用次数", value: activationCount, hint: "基于当前筛选页统计" },
          { label: "本页关联复现", value: provenCount, hint: "基于当前筛选页统计", tone: "ok" },
        ]}
      />

      {listQuery.isError ? (
        <ErrorState message={apiErrorMessage(listQuery.error, "加载 Skill 库失败")} onRetry={() => listQuery.refetch()} />
      ) : (
        <Table
          tableClassName="w-full table-fixed min-w-[760px]"
          footer={
            total > PAGE_SIZE ? <Pager page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} /> : undefined
          }
        >
          <colgroup>
            <col className="w-[36%]" />
            <col className="w-[11%]" />
            <col className="w-[9%]" />
            <col className="w-[14%]" />
            <col className="w-[18%]" />
            <col className="w-[12%]" />
          </colgroup>
          <THead>
            <TR>
              <TH className="w-[36%]">Skill</TH>
              <TH className="w-[11%]">状态</TH>
              <TH className="w-[9%]">版本</TH>
              <TH className="w-[14%]">来源</TH>
              <TH className="w-[18%]">最近激活</TH>
              <TH className="w-[12%] text-right">操作</TH>
            </TR>
          </THead>
          <TBody>
            {listQuery.isPending &&
              Array.from({ length: 5 }, (_, i) => (
                <TR key={`s-${i}`}>
                  <TD colSpan={6}><Skeleton className="h-8" /></TD>
                </TR>
              ))}
            {!listQuery.isPending && items.length === 0 && (
              <TR>
                <TD colSpan={6} className="whitespace-normal">
                  <EmptyState
                    icon={Sparkles}
                    title="Skill 库为空"
                    description="从已验证任务一键生成,或导入标准 Skill 包。"
                    action={
                      <Button variant="primary" size="sm" onClick={() => setGenerationOpen(true)}>
                        从已验证任务生成
                      </Button>
                    }
                  />
                </TD>
              </TR>
            )}
            {items.map((item) => (
              <TR key={item.id} className="cursor-pointer" onClick={() => setSelected(item)}>
                <TD className="min-w-0 overflow-hidden">
                  <div className="truncate font-medium text-ink" title={item.name}>{item.name}</div>
                  <div className="mt-0.5 truncate text-xs text-ink-3" title={item.description}>{item.description}</div>
                </TD>
                <TD>{skillPill(item.status)}</TD>
                <TD className="font-mono text-[11.5px] text-ink-2">
                  <div>{item.active_version ? `v${item.active_version}` : "未发布"}</div>
                  {item.latest_version !== item.active_version && item.latest_version ? (
                    <div className="text-[10px] text-ink-3">v{item.latest_version}</div>
                  ) : null}
                </TD>
                <TD>
                  {item.latest_source_type ? (
                    <span className="inline-block max-w-full truncate rounded-full bg-hover px-1.5 py-0.5 text-[11px] text-ink-2" title={item.latest_source_type}>
                      {item.latest_source_type}
                    </span>
                  ) : (
                    <span className="text-ink-3">—</span>
                  )}
                </TD>
                <TD className="truncate text-xs tabular-nums text-ink-3" title={item.latest_activation_at ? fmtTime(item.latest_activation_at) : undefined}>
                  {fmtTime(item.latest_activation_at)}
                </TD>
                <TD className="text-right" onClick={(event) => event.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1">
                    <RowAction label="编辑 Skill" onClick={() => setEditingSkill(item)}>
                      <Pencil />
                    </RowAction>
                    <RowAction
                      label="删除 Skill"
                      danger
                      confirm={deleteConfirm(item)}
                      onConfirm={() => deleteMutation.mutate(item)}
                    >
                      <Trash2 />
                    </RowAction>
                  </div>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}

      <GenerationModal
        open={generationOpen}
        onClose={() => setGenerationOpen(false)}
        onCompleted={(skillId) => {
          refreshAll();
          const skill = skillId ? items.find((item) => item.id === skillId) : undefined;
          if (skill) setSelected(skill);
        }}
      />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onCompleted={refreshAll} />
      <SkillDrawer
        selected={selected}
        detailQuery={detailQuery}
        onClose={() => setSelected(undefined)}
        onRefresh={refreshAll}
        onDisable={(skill) => askSetStatus(skill, "disable")}
        onArchive={(skill) => askSetStatus(skill, "archive")}
        onEdit={(skill) => setEditingSkill(skill)}
        onDelete={(skill) => askDelete(skill)}
      />
      <EditSkillModal
        skill={editingSkill}
        open={Boolean(editingSkill)}
        onClose={() => setEditingSkill(null)}
        onSaved={refreshAll}
      />
    </div>
  );
}
