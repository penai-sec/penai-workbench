import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  Network,
  Shield,
  Sparkles,
  Sun,
  Terminal,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import PlatformBrand from "../components/PlatformBrand";
import { APP_ROUTES } from "../product";
import { apiErrorMessage } from "../api/errors";
import { resolveSafeReturnTo } from "../utils/authRedirect";
import { Button, Field, Input, Spinner } from "../ui";
import { useTheme } from "../ui/theme";
import { zodResolver } from "../ui/zodResolver";
import "../workbench.css";

const connectSchema = z.object({
  token: z.string().min(1, "请输入工作台访问令牌"),
});
type ConnectForm = z.infer<typeof connectSchema>;

function useSafeTheme() {
  try {
    return useTheme();
  } catch {
    return {
      theme: "dark" as const,
      effective: "dark" as const,
      accent: "indigo" as const,
      setTheme: () => {},
      setAccent: () => {},
    };
  }
}

export default function Connect() {
  const { user: currentUser, authMode, connectWithToken } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const location = useLocation();
  const { effective, setTheme } = useSafeTheme();
  const isDark = effective === "dark";

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showToken, setShowToken] = useState(false);

  const { register, handleSubmit, formState } = useForm<ConnectForm>({
    resolver: zodResolver(connectSchema),
  });

  useEffect(() => {
    if (!currentUser) return;
    const requested = resolveSafeReturnTo(params.get("returnTo"));
    const target = requested
      ? requested + (!requested.includes("#") ? location.hash : "")
      : APP_ROUTES.workbench;
    nav(target, { replace: true });
  }, [currentUser, location.hash, nav, params]);

  const submit = handleSubmit(async (values) => {
    setError("");
    setBusy(true);
    try {
      await connectWithToken(values.token);
      const destination = resolveSafeReturnTo(params.get("returnTo"));
      nav(
        destination
          ? destination + (!destination.includes("#") ? location.hash : "")
          : APP_ROUTES.workbench,
      );
    } catch (e) {
      setError(apiErrorMessage(e, "连接失败，请核对工作台令牌是否有效"));
    } finally {
      setBusy(false);
    }
  });

  return (
    <div className="login-tech-bg min-h-screen w-full flex flex-col justify-between relative overflow-x-hidden select-none transition-colors duration-200">
      <header className="w-full max-w-7xl mx-auto flex items-center justify-between px-6 sm:px-12 pt-6 sm:pt-8 z-20">
        <PlatformBrand href={APP_ROUTES.workbench} />

        <div className="flex items-center gap-3">
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-accent-soft text-accent border border-accent/20">
            <Sparkles className="size-3.5" /> 独立安全工作台
          </div>

          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className="size-9 rounded-lg bg-surface border border-line text-ink-2 hover:text-ink hover:bg-hover flex items-center justify-center transition-all cursor-pointer shadow-xs"
            aria-label={isDark ? "切换为浅色模式" : "切换为深色模式"}
            title={isDark ? "切换为浅色模式" : "切换为深色模式"}
          >
            {isDark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4 text-slate-700" />}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 sm:px-12 flex flex-col lg:flex-row items-center justify-between gap-12 lg:gap-16 my-auto py-8 sm:py-10 z-10">
        <section className="lg:w-1/2 flex flex-col justify-center space-y-6 text-ink select-none">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-accent-soft text-accent border border-accent/20 w-fit">
              <Terminal className="size-3.5" /> 智能渗透与红蓝对抗协作空间
            </div>
            <h2 className="text-2xl sm:text-3xl xl:text-4xl font-bold tracking-tight text-ink font-heading leading-snug">
              AI 驱动的自动化渗透测试工作台
            </h2>
            <p className="text-xs sm:text-sm text-ink-2 leading-relaxed max-w-lg">
              工作台与管理核心解耦运行。使用管理员签发的个人工作台令牌接入授权项目，开展 Copilot 对话协同、漏洞验证与证据归档。
            </p>
          </div>

          <div className="grid gap-3 pt-1">
            <div className="p-3.5 rounded-xl border border-line bg-surface/90 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-accent-soft text-accent shrink-0 mt-0.5">
                  <Terminal className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-ink">Copilot 混合意图副驾驶</h3>
                  <p className="text-xs text-ink-2 mt-1 leading-relaxed">
                    支持自然语言下发任务与意图拆解，自主生成高质量 Payload 与探测决策。
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-line bg-surface/90 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-ok/10 text-ok shrink-0 mt-0.5">
                  <CheckCircle2 className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-ink">实锤证据链与无损验证</h3>
                  <p className="text-xs text-ink-2 mt-1 leading-relaxed">
                    全链路抓取真实 HTTP 交互报文、终端回显与执行快照，严格核对授权范围。
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-line bg-surface/90 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-accent-soft text-accent shrink-0 mt-0.5">
                  <Network className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-ink">按令牌严格隔离授权</h3>
                  <p className="text-xs text-ink-2 mt-1 leading-relaxed">
                    令牌仅在工作台网关加密保存，管理端可随时收窄项目范围或秒级吊销。
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="lg:w-auto w-full flex justify-center lg:justify-end">
          <div className="w-full max-w-[420px] rounded-2xl bg-surface border border-line-strong shadow-lg p-7 sm:p-9 text-ink transition-all">
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink font-heading">
              连接你的工作台
            </h1>
            <p className="text-xs sm:text-sm text-ink-2 mt-2 leading-relaxed">
              {authMode === "single_token"
                ? "当前为单令牌模式，请检查工作台配置。"
                : "请输入管理员为你分配的工作台访问令牌（pai_wb_...）。"}
            </p>

            <form
              className="mt-6 flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <Field
                label="工作台访问令牌"
                htmlFor="workbench-token-input"
                required
                error={formState.errors.token?.message}
              >
                <div className="relative flex items-center">
                  <KeyRound className="absolute left-3.5 size-4 text-ink-3 pointer-events-none" />
                  <Input
                    id="workbench-token-input"
                    type={showToken ? "text" : "password"}
                    autoComplete="off"
                    autoFocus
                    placeholder="pai_wb_..."
                    {...register("token")}
                    invalid={!!formState.errors.token}
                    className="h-11 pl-10 pr-10 rounded-lg bg-elevated/80 border-line-strong font-mono text-sm focus:border-accent"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={showToken ? "隐藏令牌" : "显示令牌"}
                    onClick={() => setShowToken((prev) => !prev)}
                    className="absolute right-3 p-1 text-ink-3 hover:text-ink transition-colors cursor-pointer"
                  >
                    {showToken ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>

              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-xs leading-snug animate-penai-fade-in">
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                variant="primary"
                type="submit"
                disabled={busy}
                className="h-11.5 w-full rounded-lg text-sm font-semibold tracking-wide shadow-card cursor-pointer mt-1"
              >
                {busy ? (
                  <>
                    <Spinner className="size-4" />
                    <span>正在校验并连接…</span>
                  </>
                ) : (
                  <span>连接工作台</span>
                )}
              </Button>
            </form>

            <div className="mt-5 pt-4 border-t border-line text-center">
              <p className="wb-auth-hint text-xs text-ink-3">
                没有令牌或令牌已过期？请联系平台管理员在用户管理中签发。
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-7xl mx-auto px-6 sm:px-12 pb-6 text-center text-xs text-ink-3 flex items-center justify-center gap-2 z-20">
        <Shield className="size-3.5 text-ink-3 shrink-0" />
        <span>令牌由工作台网关加密托管 · 仅限获授权项目与工作台接口</span>
      </footer>
    </div>
  );
}
