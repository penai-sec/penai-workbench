import { useState } from "react";
import api from "../api/client";
import { apiErrorMessage } from "../api/errors";
import { Modal, Textarea, toast } from "../ui";

interface Props {
  projectId: number;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const SOURCE_TYPES = [
  { value: "TEXT", label: "逐行文本" },
  { value: "CSV", label: "CSV" },
  { value: "JSON", label: "JSON" },
];

export default function AssetImportDialog({ projectId, open, onClose, onSuccess }: Props) {
  const [values, setValues] = useState<Record<string, string>>({ source_type: "TEXT" });
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!values.content?.trim()) { toast.warning("请输入要导入的资产"); return; }
    setBusy(true);
    try {
      const { data } = await api.post(`/api/projects/${projectId}/assets/import`, {
        source_type: values.source_type,
        content: values.content,
        filename: values.filename || null,
      });
      const stats = data.stats || {};
      toast.success(`导入完成：新增 ${stats.created ?? 0}，更新 ${stats.updated ?? 0}，跳过 ${stats.skipped ?? 0}`);
      setValues({ source_type: "TEXT" });
      onClose();
      onSuccess();
    } catch (error) {
      toast.error(apiErrorMessage(error, "导入失败"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="批量导入资产"
      open={open}
      onOpenChange={onClose}
      size="lg"
      footer={
        <>
          <button onClick={onClose}>取消</button>
          <button className="wb-primary" disabled={busy} onClick={() => void submit()}>开始导入</button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--text-2)]">导入格式</span>
          <div className="flex gap-1 rounded-sm border border-line bg-canvas p-1">
            {SOURCE_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                aria-pressed={values.source_type === type.value}
                onClick={() => setValues((prev) => ({ ...prev, source_type: type.value }))}
                className={`flex-1 cursor-pointer rounded-[7px] px-3 py-1.5 text-xs transition-colors ${values.source_type === type.value ? "bg-accent-soft font-medium text-accent" : "text-ink-2 hover:text-ink"}`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--text-2)]">来源标记(可选)</span>
          <input
            placeholder="例如：bugcrowd-scope.txt"
            className="h-8.5 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-[13px] text-[var(--text-1)] outline-none focus:border-[var(--accent)]"
            value={values.filename ?? ""}
            onChange={(event) => setValues((prev) => ({ ...prev, filename: event.target.value }))}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--text-2)]">资产内容<span className="ml-0.5 text-danger">*</span></span>
          <Textarea
            rows={10}
            placeholder={"TEXT 格式：每行一个域名/IP/URL\nCSV 格式：value,asset_type 两列\nJSON 格式：[\"value\": \"example.com\", \"asset_type\": \"DOMAIN\"]"}
            value={values.content ?? ""}
            onChange={(event) => setValues((prev) => ({ ...prev, content: event.target.value }))}
          />
        </label>
      </div>
    </Modal>
  );
}
