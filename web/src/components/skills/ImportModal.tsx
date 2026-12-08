import { useEffect, useState, type InputHTMLAttributes } from "react";
import { useMutation } from "@tanstack/react-query";
import { CloudUpload } from "lucide-react";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import { Button, Modal, toast } from "../../ui";
import { cn } from "../../ui/cn";
import type { Skill } from "./types";

/** 导入标准 Skill 包（ZIP 或目录）弹窗。 */
export default function ImportModal({
  open,
  onClose,
  onCompleted,
}: {
  open: boolean;
  onClose: () => void;
  onCompleted: () => void;
}) {
  const [mode, setMode] = useState<"ZIP" | "DIRECTORY">("ZIP");
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    if (open) {
      setMode("ZIP");
      setFiles([]);
      setProgress(0);
      setUploadError("");
    }
  }, [open]);

  const importMutation = useMutation({
    mutationFn: async () => {
      setUploadError("");
      setProgress(0);
      const body = new FormData();
      if (mode === "ZIP") {
        body.append("archive", files[0]);
      } else {
        files.forEach((file) => {
          body.append("files", file);
          body.append("paths", file.webkitRelativePath || file.name);
        });
      }
      const { data } = await api.post<{ skill: Skill; created: boolean }>("/api/skills/imports", body, {
        onUploadProgress: (event) => {
          if (event.total) setProgress(Math.round((100 * event.loaded) / event.total));
        },
      });
      return data;
    },
    onSuccess: (data) => {
      setProgress(100);
      toast.success(data.created ? "Skill 已导入为 DRAFT" : "相同版本已存在,已幂等复用");
      onCompleted();
      onClose();
    },
    onError: (error) => {
      const msg = apiErrorMessage(error, "导入 Skill 失败");
      setProgress(0);
      setUploadError(msg);
      toast.error(msg);
    },
  });

  return (
    <Modal
      open={open}
      onOpenChange={onClose}
      title="导入标准 Skill"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button
            variant="primary"
            disabled={files.length === 0 || importMutation.isPending}
            onClick={() => {
              if (files.length === 0) {
                toast.warning("请选择标准 Skill 包");
                return;
              }
              importMutation.mutate();
            }}
          >
            {importMutation.isPending ? "导入中…" : "检查并导入"}
          </Button>
        </>
      }
    >
      <div className="mb-4 rounded-md border border-accent/30 bg-accent-soft px-3.5 py-3 text-xs leading-relaxed text-ink-2">
        <span className="font-medium text-ink">原样保存,原样导出。</span>{" "}
        名称、描述和内容全部来自 SKILL.md;未知 frontmatter 与附加文件会被保留,不会注入 penai.yaml、.penai 或 evals。
      </div>

      <div className="flex gap-1 rounded-sm border border-line bg-canvas p-1">
        {(["ZIP", "DIRECTORY"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => {
              setMode(key);
              setFiles([]);
              setProgress(0);
              setUploadError("");
            }}
            className={cn(
              "flex-1 cursor-pointer rounded-[7px] px-3 py-2 text-xs transition-colors",
              mode === key ? "bg-accent-soft font-medium text-accent" : "text-ink-2 hover:text-ink",
            )}
          >
            {key === "ZIP" ? "ZIP 文件" : "Skill 目录"}
          </button>
        ))}
      </div>

      <label className="mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-md border border-dashed border-line-strong px-4 py-8 text-center transition-colors hover:border-accent/50">
        <CloudUpload className="size-7 text-accent" />
        <div className="text-[13px] text-ink">
          {mode === "ZIP" ? "选择一个 .zip 文件" : "选择包含 SKILL.md 的目录"}
        </div>
        <div className="text-xs text-ink-3">导入后固定为 DRAFT,不会替换当前线上版本</div>
        {mode === "ZIP" ? (
          <input
            className="sr-only"
            type="file"
            accept=".zip,application/zip"
            onChange={(event) => {
              setFiles(Array.from(event.target.files || []));
              setProgress(0);
              setUploadError("");
            }}
          />
        ) : (
          <input
            className="sr-only"
            type="file"
            multiple
            {...({ webkitdirectory: "", directory: "" } as InputHTMLAttributes<HTMLInputElement>)}
            onChange={(event) => {
              setFiles(Array.from(event.target.files || []));
              setProgress(0);
              setUploadError("");
            }}
          />
        )}
      </label>

      {files.length > 0 && (
        <div className="mt-4">
          <div className="text-[13px] font-medium text-ink">
            标准清单预览 · {files.length} 个文件
          </div>
          <div className="mt-2 max-h-44 overflow-y-auto rounded-md border border-line">
            {files.slice(0, 80).map((file) => (
              <div
                key={file.webkitRelativePath || file.name}
                className="flex items-center justify-between gap-3 border-b border-line px-3 py-1.5 text-xs last:border-0"
              >
                <span className="min-w-0 truncate font-mono text-[11px] text-ink-2">
                  {file.webkitRelativePath || file.name}
                </span>
                <span className="shrink-0 text-ink-3 tabular-nums">
                  {Math.ceil(file.size / 1024)} KB
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {uploadError && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-danger/30 bg-sev-critical/10 px-3 py-2 text-xs text-danger"
        >
          {uploadError}
        </div>
      )}

      {(importMutation.isPending || progress > 0) && !uploadError && (
        <div className="mt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-hover">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                importMutation.isPending ? "bg-accent" : "bg-ok",
              )}
              style={{ width: `${importMutation.isPending ? Math.max(progress, 8) : 100}%` }}
            />
          </div>
          <div className="mt-1.5 text-center text-[11px] text-ink-3">
            {importMutation.isPending ? `上传中 ${progress}%` : "完成"}
          </div>
        </div>
      )}
    </Modal>
  );
}
