import { useEffect, useState } from "react";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";

interface Entry {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
}

export default function WorkspaceTab({ taskId }: { taskId: number }) {
  const [cwd, setCwd] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [file, setFile] = useState<{ path: string; content: string | null; binary: boolean } | null>(
    null
  );
  const [err, setErr] = useState("");

  const load = (path: string) => {
    setErr("");
    api
      .get(`/api/tasks/${taskId}/workspace/list?path=${encodeURIComponent(path)}`)
      .then((r) => {
        setEntries(r.data);
        setCwd(path);
        setFile(null);
      })
      .catch((e) => setErr(apiErrorMessage(e, "无法读取目录")));
  };

  useEffect(() => {
    load("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  const openFile = (path: string) => {
    api.get(`/api/tasks/${taskId}/workspace/file?path=${encodeURIComponent(path)}`).then((r) => {
      setFile(r.data);
    });
  };

  const download = (path: string) => {
    window.open(
      `/api/tasks/${taskId}/workspace/file?path=${encodeURIComponent(path)}&download=true`,
      "_blank"
    );
  };

  const parent = cwd.includes("/") ? cwd.split("/").slice(0, -1).join("/") : "";

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="rounded-lg border border-line bg-surface p-3 overflow-auto max-h-[560px] shadow-card">
        <div className="text-xs text-ink-3 mb-2 break-all font-mono">/{cwd || ""}</div>
        {err && <div className="text-danger text-xs mb-2">{err}</div>}
        {cwd && (
          <div
            onClick={() => load(parent)}
            className="flex items-center gap-2 py-1 px-2 rounded hover:bg-hover cursor-pointer text-sm text-ink-2"
          >
            📁 ..
          </div>
        )}
        {entries.map((e) => (
          <div
            key={e.path}
            onClick={() => (e.is_dir ? load(e.path) : openFile(e.path))}
            className="flex items-center justify-between gap-2 py-1 px-2 rounded hover:bg-hover cursor-pointer text-sm"
          >
            <span className="text-ink truncate">
              {e.is_dir ? "📁" : "📄"} {e.name}
            </span>
            {!e.is_dir && (
              <span className="text-[10px] text-ink-3 shrink-0">{fmtSize(e.size)}</span>
            )}
          </div>
        ))}
        {entries.length === 0 && !err && (
          <div className="text-ink-3 text-xs py-4 text-center">空目录</div>
        )}
      </div>

      <div className="md:col-span-2 rounded-lg border border-line bg-surface p-4 overflow-auto max-h-[560px] shadow-card">
        {file ? (
          <>
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs text-ink-2 font-mono break-all">{file.path}</div>
              <button
                onClick={() => download(file.path)}
                className="px-2.5 py-1 rounded text-xs bg-surface border border-line text-ink hover:bg-hover transition-colors"
              >
                下载
              </button>
            </div>
            {file.binary ? (
              <div className="text-ink-3 text-sm py-6 text-center">
                二进制文件，无法预览，请下载查看
              </div>
            ) : (
              <pre className="text-[11px] text-ink font-mono whitespace-pre-wrap break-all bg-log border border-line rounded p-3">
                {file.content}
              </pre>
            )}
          </>
        ) : (
          <div className="text-ink-3 text-sm py-6 text-center">选择左侧文件查看内容（源码、PoC 脚本、报告等）</div>
        )}
      </div>
    </div>
  );
}

function fmtSize(n: number): string {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}K`;
  return `${(n / 1024 / 1024).toFixed(1)}M`;
}
