import { toast } from "../ui/toaster";

/**
 * 安全复制到剪贴板：优先使用 Clipboard API，在内网 HTTP 或无权限环境降级为 execCommand。
 */
export async function copyToClipboard(text: string, label?: string): Promise<boolean> {
  if (!text) return false;
  let copied = false;

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied && typeof document !== "undefined") {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "-9999px";
    document.body.appendChild(textarea);
    try {
      textarea.select();
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    } finally {
      document.body.removeChild(textarea);
    }
  }

  if (copied) {
    toast.success(label ? `已复制${label}` : "已复制到剪贴板");
  } else {
    toast.error("无法访问剪贴板，请手动选中文本复制");
  }
  return copied;
}
