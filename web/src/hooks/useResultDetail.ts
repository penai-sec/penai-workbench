import { useEffect, useState } from "react";
import { getResult, type ResultDetail, type ResultRef } from "../api/results";
import { apiErrorMessage } from "../api/errors";

type Snapshot = { key: string; detail?: ResultDetail; error?: string; loading: boolean };

export function useResultDetail(reference: ResultRef, retry: number, visible: boolean): Snapshot {
  const key = JSON.stringify(reference);
  const [snapshot, setSnapshot] = useState<Snapshot>({ key, loading: true });
  useEffect(() => {
    if (!visible) return;
    let live = true;
    setSnapshot({ key, loading: true });
    const read = async () => {
      try {
        const detail = await getResult(reference);
        if (live) setSnapshot({ key, detail, loading: false });
      } catch (cause) {
        if (live) setSnapshot({ key, error: apiErrorMessage(cause, "成果详情读取失败"), loading: false });
      }
    };
    void read();
    const timer = window.setInterval(() => { if (!document.hidden) void read(); }, 15000);
    return () => { live = false; window.clearInterval(timer); };
  }, [key, retry, visible]);
  return snapshot.key === key ? snapshot : { key, loading: true };
}
