import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import { Button, ErrorState, Field, Input, Modal } from "../../ui";
import { fmtTime } from "../../ui/format";
import { CheckCircle2, Plus, Search } from "lucide-react";
import CopilotMarkdown from "../copilot/CopilotMarkdown";
interface Conversation {
  id: number;
  title: string;
  project_id: number | null;
  project_name?: string | null;
  status: string;
  updated_at?: string;
}
interface Workspace {
  bot_name: string;
  enabled: boolean;
  conversation_id: number | null;
  current: Conversation | null;
  projects: { id: number; name: string }[];
  conversations: Conversation[];
  total: number;
  page: number;
  page_size: number;
}
interface History {
  title: string;
  items: { id: number; role: string; content: string; created_at: string }[];
  before: number | null;
}
export default function MobileImWorkspace({
  identityId,
  onApprovals,
}: {
  identityId: number;
  onApprovals: () => void;
}) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [project, setProject] = useState("");
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [archived, setArchived] = useState(false);
  const [preview, setPreview] = useState<Conversation | null>(null);
  const [before, setBefore] = useState<number | undefined>();
  const uri = `/api/im/identities/${identityId}`;
  const query = useQuery({
    queryKey: ["mobile-im-workspace", identityId, q, page, archived],
    queryFn: async () =>
      (
        await api.get<Workspace>(`${uri}/workspace`, {
          params: { q, page, page_size: 20, include_archived: archived },
        })
      ).data,
    placeholderData: (prev) => prev,
  });
  const history = useQuery({
    queryKey: ["mobile-im-history", identityId, preview?.id, before],
    queryFn: async () =>
      (
        await api.get<History>(`${uri}/conversations/${preview!.id}/messages`, {
          params: { before },
        })
      ).data,
    enabled: !!preview,
  });
  const select = async (conversation?: Conversation) => {
    setBusy(true);
    setError("");
    setDone("");
    try {
      await api.post(
        `${uri}/conversation`,
        conversation
          ? {
              conversation_id: conversation.id,
              restore: conversation.status === "ARCHIVED",
            }
          : {
              conversation_id: null,
              project_id: project ? Number(project) : null,
            },
      );
      await client.invalidateQueries({
        queryKey: ["mobile-im-workspace", identityId],
      });
      setPreview(null);
      setDone("已切换，现在可以回到 IM 继续对话。原会话和运行中的工作保留。");
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const scope = (conversation: Conversation) =>
    conversation.project_id
      ? conversation.project_name ||
        query.data?.projects?.find((p) => p.id === conversation.project_id)
          ?.name ||
        `项目 #${conversation.project_id}`
      : "通用对话 · 未指定项目";
  if (query.isError)
    return (
      <ErrorState
        title="无法打开 IM 对话"
        message={apiErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  return (
    <section className="space-y-6 pb-6" aria-label="IM 会话管理">
      <div className="border-b border-line pb-4">
        <p className="text-xs text-ink-3">
          {query.data?.bot_name || "IM 对话"} · 当前会话
        </p>
        <h2 className="mt-2 break-words font-semibold">
          {query.data?.current?.title || "尚未选择会话"}
        </h2>
        <p className="mt-1 text-sm text-ink-3">
          {query.data?.current
            ? scope(query.data.current)
            : "可先开始通用对话，查询不会自动绑定项目。"}
        </p>
        <Button className="mt-3" size="sm" onClick={onApprovals}>
          查看待我审批
        </Button>
      </div>
      {done && (
        <p
          role="status"
          className="flex items-start gap-2 text-sm text-emerald-700"
        >
          <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
          {done}
        </p>
      )}
      {query.isPending && (
        <p role="status" className="text-sm text-ink-3">
          正在读取会话…
        </p>
      )}
      <div className="space-y-3">
        <Field label="新对话项目">
          <select
            aria-label="新对话项目"
            value={project}
            onChange={(e) => setProject(e.target.value)}
            className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm"
          >
            <option value="">通用对话 · 未指定项目</option>
            {(query.data?.projects || []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Button
          variant="primary"
          disabled={busy || !query.data?.enabled}
          onClick={() => void select()}
        >
          <Plus size={16} />
          开始新对话
        </Button>
        <p className="text-xs text-ink-3">
          切换项目时开始新对话，历史记录中的项目保持不变。
        </p>
      </div>
      <div className="space-y-3 border-t border-line pt-5">
        <h3 className="text-sm font-semibold">历史对话</h3>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setQ(draft.trim());
            setPage(1);
          }}
        >
          <Input
            aria-label="搜索历史对话"
            placeholder="搜索标题或聊天内容"
            value={draft}
            maxLength={200}
            onChange={(e) => setDraft(e.target.value)}
          />
          <Button type="submit" aria-label="查询历史对话">
            <Search size={16} />
            搜索
          </Button>
        </form>
        <label className="flex items-center gap-2 text-xs text-ink-3">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => {
              setArchived(e.target.checked);
              setPage(1);
            }}
          />
          包含归档对话
        </label>
        <p className="text-xs text-ink-3">共 {query.data?.total || 0} 条对话</p>
        <div className="divide-y divide-line">
          {query.data?.conversations.map((conversation) => (
            <article key={conversation.id} className="space-y-3 py-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h4 className="break-words text-sm font-medium">
                    {conversation.title}
                  </h4>
                  <p className="mt-1 break-words text-xs text-ink-3">
                    {scope(conversation)} · #{conversation.id}
                    {conversation.status === "ARCHIVED" ? " · 已归档" : ""}
                  </p>
                  <p className="mt-1 text-xs text-ink-3">
                    {fmtTime(conversation.updated_at)}
                  </p>
                </div>
                {conversation.id === query.data?.conversation_id && (
                  <span className="shrink-0 text-xs text-emerald-600">
                    当前
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    setPreview(conversation);
                    setBefore(undefined);
                  }}
                >
                  查看记录
                </Button>
                <Button
                  size="sm"
                  disabled={
                    busy ||
                    !query.data?.enabled ||
                    (conversation.id === query.data.conversation_id &&
                      conversation.status !== "ARCHIVED")
                  }
                  onClick={() => void select(conversation)}
                >
                  {conversation.status === "ARCHIVED"
                    ? "恢复并继续"
                    : "继续对话"}
                </Button>
              </div>
            </article>
          ))}
        </div>
        {query.data?.conversations.length === 0 && (
          <p className="py-5 text-sm text-ink-3">未找到符合条件的对话。</p>
        )}
        <div className="flex items-center justify-end gap-3 text-xs">
          <Button
            size="sm"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            上一页
          </Button>
          <span>第 {page} 页</span>
          <Button
            size="sm"
            disabled={page * 20 >= (query.data?.total || 0)}
            onClick={() => setPage(page + 1)}
          >
            下一页
          </Button>
        </div>
      </div>
      {!query.data?.enabled && query.data && (
        <p className="text-sm text-ink-3">
          机器人已断开，请在账户菜单「远程控制」中重新连接。
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Modal
        open={!!preview}
        onOpenChange={(open) => !open && setPreview(null)}
        title={preview?.title || "聊天记录"}
      >
        {preview && (
          <div className="space-y-4">
            <p className="text-xs text-ink-3">
              {scope(preview)} · #{preview.id} · 查看记录不会切换 IM 会话
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={!history.data?.before || history.isFetching}
                onClick={() => setBefore(history.data!.before!)}
              >
                更早消息
              </Button>
              <Button
                size="sm"
                disabled={!before}
                onClick={() => setBefore(undefined)}
              >
                最近消息
              </Button>
            </div>
            {history.isPending && <p role="status">正在读取记录…</p>}
            {history.isError && (
              <p role="alert">{apiErrorMessage(history.error)}</p>
            )}
            <div className="divide-y divide-line">
              {history.data?.items.map((message) => (
                <article key={message.id} className="space-y-2 py-4">
                  <p className="text-xs text-ink-3">
                    {message.role === "user" ? "你" : "Copilot"} ·{" "}
                    {fmtTime(message.created_at)}
                  </p>
                  <div className="min-w-0 overflow-x-auto break-words text-sm">
                    {message.role === "user" ? (
                      <p className="whitespace-pre-wrap">{message.content}</p>
                    ) : (
                      <CopilotMarkdown>{message.content}</CopilotMarkdown>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {history.data?.items.length === 0 && (
              <p className="text-sm text-ink-3">此对话尚无消息。</p>
            )}
            <Button
              variant="primary"
              disabled={busy || !query.data?.enabled}
              onClick={() => void select(preview)}
            >
              {preview.status === "ARCHIVED"
                ? "恢复并继续此对话"
                : "在 IM 继续此对话"}
            </Button>
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
          </div>
        )}
      </Modal>
    </section>
  );
}
