// 后端错误结构：FastAPI detail 可能是字符串、校验错误数组或结构化 problem 对象。
import axios from "axios";
import { asRecord, asString } from "../utils/record";

export interface ApiProblem {
  code?: string;
  message: string;
  hint?: string;
  endpoint?: string;
  retryable?: boolean;
  status?: number;
}

export class ChangeCancelledError extends Error {
  readonly code = "CHANGE_CANCELLED";
  constructor(message = "操作已取消") {
    super(message);
    this.name = "ChangeCancelledError";
  }
}

export function isCanceledError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof ChangeCancelledError) return true;
  if (axios.isCancel(error)) return true;
  const rec = asRecord(error);
  if (!rec) return false;
  return (
    rec.code === "ERR_CANCELED" ||
    rec.code === "CHANGE_CANCELLED" ||
    rec.name === "AbortError" ||
    rec.name === "CanceledError"
  );
}

function axiosStatus(error: Record<string, unknown>): number | undefined {
  const response = asRecord(error.response);
  const status = response ? response.status : undefined;
  return typeof status === "number" ? status : undefined;
}

/** 解析 axios 错误里 response.data.detail 的三种后端形态。 */
function problemFromDetail(detail: unknown, status: number | undefined, fallback: string): ApiProblem | undefined {
  if (typeof detail === "string" && detail.trim()) {
    return { message: detail, status };
  }
  const record = asRecord(detail);
  if (record) {
    return {
      code: asString(record.code),
      message: asString(record.message) || fallback,
      hint: asString(record.hint),
      endpoint: asString(record.endpoint),
      retryable: record.retryable === true,
      status,
    };
  }
  if (Array.isArray(detail)) {
    const validation = detail
      .map((item) => asString(asRecord(item)?.msg))
      .filter(Boolean)
      .join("；");
    if (validation) return { message: validation, status };
  }
  return undefined;
}

/**
 * 把任意抛出的错误（axios 错误、Error 实例、字符串、unknown）归一化成 ApiProblem。
 * 统一入口：页面代码不再各自拆 e?.response?.data?.detail。
 */
export function toApiProblem(error: unknown, fallback = "请求失败"): ApiProblem {
  if (isCanceledError(error)) {
    return { code: "CANCELED", message: "操作已取消" };
  }
  const record = asRecord(error);
  if (record) {
    const status = axiosStatus(record);
    if (record.response !== undefined) {
      // axios 错误：优先取后端 detail，其次 HTTP 状态码描述
      const data = asRecord(asRecord(record.response)?.data);
      const fromDetail = problemFromDetail(data?.detail, status, fallback);
      if (fromDetail) return fromDetail;
      const message = asString(record.message);
      if (status !== undefined) {
        return { message: message || `${fallback}（HTTP ${status}）`, status };
      }
      return { message: message || fallback };
    }
    const code = asString(record.code);
    if (code === "ECONNABORTED") {
      return { code, message: "请求超时，请检查服务负载或网络后重试", retryable: true };
    }
    if (code === "ERR_NETWORK") {
      return { code, message: "网络连接中断，无法连接到服务端", retryable: true };
    }
    // 非 axios 的对象错误：直接读 message（如 DOMException、自定义错误对象）
    const message = asString(record.message);
    if (message === "Network Error") {
      return { code: "ERR_NETWORK", message: "网络连接失败，请确认服务是否正常运行", retryable: true };
    }
    if (message && /^timeout of \d+ms exceeded$/.test(message)) {
      return { code: "ECONNABORTED", message: "请求响应超时，请稍后重试", retryable: true };
    }
    if (message) return { message };
    return { message: fallback };
  }
  if (typeof error === "string" && error.trim()) {
    return { message: error };
  }
  return { message: fallback };
}

export function apiErrorMessage(error: unknown, fallback = "请求失败"): string {
  const problem = toApiProblem(error, fallback);
  return problem.hint ? `${problem.message}：${problem.hint}` : problem.message;
}

/** Download errors use Blob responses; preserve the server's typed reason. */
export async function apiFileErrorMessage(error: unknown, fallback = "文件读取失败"): Promise<string> {
  const record = asRecord(error);
  const response = asRecord(record?.response);
  if (!(response?.data instanceof Blob)) return apiErrorMessage(error, fallback);
  try {
    const data: unknown = JSON.parse(await response.data.text());
    return apiErrorMessage({ response: { ...response, data } }, fallback);
  } catch (cause) {
    if (!(cause instanceof SyntaxError)) throw cause;
    return apiErrorMessage(error, fallback);
  }
}
