import { useContext, useEffect, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";
import { EvidenceAccessContext } from "./EvidenceAccessContext";
import { Button, Modal, Skeleton } from "../ui";
import api from "../api/client";
import { apiFileErrorMessage } from "../api/errors";
import type { ReportScreenshot } from "../api/types";

export default function ReportEvidenceImage({
  taskId,
  screenshot,
  mediaUrl,
  onOpenLightbox,
  onBlobReady,
}: {
  taskId: number;
  screenshot: ReportScreenshot;
  mediaUrl?: string;
  onOpenLightbox?: (payload: { src: string; screenshot: ReportScreenshot }, opener: HTMLButtonElement | null) => void;
  onBlobReady?: (screenshotId: string, src: string) => void;
}) {
  const [src, setSrc] = useState("");
  const [zoomed, setZoomed] = useState(false);
  const [originalSize, setOriginalSize] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const access = useContext(EvidenceAccessContext);
  const [failed, setFailed] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    setFailed("");
    setSrc("");
    onBlobReady?.(screenshot.id, "");
    api
      .get(
        mediaUrl ||
          screenshot.media_url ||
          access?.reportMediaUrl(taskId, screenshot.id) ||
          `/api/tasks/${taskId}/report/media/${screenshot.id}`,
        { responseType: "blob" },
      )
      .then(({ data }) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(data);
        setSrc(objectUrl);
        onBlobReady?.(screenshot.id, objectUrl);
      })
      .catch(async (cause) => {
        const reason = await apiFileErrorMessage(cause, "截图文件不可用");
        if (active) setFailed(reason);
      });
    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        onBlobReady?.(screenshot.id, "");
      }
    };
  }, [mediaUrl, screenshot.media_url, screenshot.id, taskId, access, attempt]);

  if (failed) {
    return (
      <div className="evidence-gap" role="alert">
        <span>{failed}，请核对归档状态或重新加载。</span>
        <Button size="sm" variant="ghost" onClick={() => setAttempt((prev) => prev + 1)}>
          重试加载
        </Button>
      </div>
    );
  }
  if (!src) return <Skeleton className="evidence-image-skeleton h-40 w-full" />;
  return (
    <>
      <button
        ref={opener}
        type="button"
        className="evidence-image-opener"
        onClick={() => {
          if (onOpenLightbox) {
            onOpenLightbox({ src, screenshot }, opener.current);
            return;
          }
          setOriginalSize(false);
          setZoomed(true);
        }}
      >
        <img
          src={src}
          alt={screenshot.caption}
          className="evidence-image"
          onError={() => setFailed("截图无法解码")}
        />
        <span>
          <Maximize2 className="size-3.5" />
          查看大图
        </span>
      </button>
      {!onOpenLightbox && (
        <Modal
          open={zoomed}
          onOpenChange={(open) => {
            setZoomed(open);
            if (!open) requestAnimationFrame(() => opener.current?.focus());
          }}
          title="图像证据"
          description={screenshot.caption}
          size="full"
          footer={
            <Button size="sm" onClick={() => setOriginalSize(!originalSize)}>
              {originalSize ? "适应宽度" : "原始尺寸"}
            </Button>
          }
        >
          <div className="overflow-x-auto">
            <img
              src={src}
              alt={screenshot.caption}
              className={originalSize ? "max-w-none" : "mx-auto max-w-full"}
            />
          </div>
        </Modal>
      )}
    </>
  );
}
