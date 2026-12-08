import { useEffect, useRef, useState } from "react";
import { ImageDown } from "lucide-react";
import api from "../api/client";
import { apiFileErrorMessage } from "../api/errors";
import { Button, ErrorState, Modal, Spinner, buttonVariants } from "../ui";

function ReceiptImagePreview({ taskId, actionId, onClose }: {
  taskId: number;
  actionId: number;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [image, setImage] = useState<{ url: string; count: number }>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let url = "";
    setImage(undefined);
    setError("");
    api.get<Blob>(`/api/tasks/${taskId}/actions/${actionId}/receipt-image`, {
      params: { page }, responseType: "blob", signal: controller.signal,
    }).then(({ data, headers }) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(data);
      setImage({ url, count: Number(headers["x-receipt-pages"]) || 1 });
    }).catch(async (cause) => {
      const message = await apiFileErrorMessage(cause, "回执图生成失败");
      if (!controller.signal.aborted) setError(message);
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [taskId, actionId, page, retry]);

  return (
    <Modal open onOpenChange={(open) => { if (!open) onClose(); }} size="2xl"
      title="执行回执图" description={`来源动作 #${actionId} · 归档回执渲染`}
      footer={image && <>
        <Button size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</Button>
        <span className="self-center text-xs text-ink-2">{page} / {image.count}</span>
        <Button size="sm" disabled={page >= image.count} onClick={() => setPage(page + 1)}>下一页</Button>
        <a className={buttonVariants({ size: "sm" })} href={image.url} download={`receipt-${actionId}-${page}.png`}>下载 PNG</a>
      </>}>
      {error ? <ErrorState message={error} onRetry={() => setRetry(retry + 1)} />
        : image ? <img className="mx-auto block h-auto max-w-full" src={image.url} alt={`动作 #${actionId} 的回执图，第 ${page} 页`} />
          : <div className="flex justify-center py-8"><Spinner /></div>}
    </Modal>
  );
}

export default function ReceiptImageButton({ taskId, actionId }: { taskId: number; actionId: number }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <Button ref={trigger} size="sm" variant="ghost" onClick={() => setOpen(true)}><ImageDown />查看回执图</Button>
    {open && <ReceiptImagePreview taskId={taskId} actionId={actionId} onClose={() => {
      setOpen(false);
      requestAnimationFrame(() => trigger.current?.focus());
    }} />}
  </>;
}
