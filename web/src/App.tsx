import { lazy, Suspense, type ReactNode } from "react";
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { ThemeProvider } from "./ui/theme";
import { QueryProvider } from "./ui/query";
import { ConfirmProvider } from "./ui/ConfirmDialog";
import { TooltipProvider } from "./ui/Tooltip";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { ErrorState } from "./ui/ErrorState";
import { PenaiToaster } from "./ui/toaster";
import ConfigurationReview from "./components/ConfigurationReview";
import { APP_ROUTES } from "./product";

const Connect = lazy(() => import("./pages/Connect"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Workbench = lazy(() => import("./pages/Workbench"));
const TaskDetail = lazy(() => import("./pages/TaskDetail"));
const McpServices = lazy(() => import("./pages/McpServices"));
const SkillLibraryPage = lazy(() => import("./pages/SkillLibrary"));
const WorkbenchShell = lazy(() => import("./shell/WorkbenchShell"));
const ProjectManagement = lazy(() => import("./pages/ProjectManagement"));
const ReportReader = lazy(() => import("./pages/ReportReader"));
const VulnerabilityDetail = lazy(() => import("./pages/VulnerabilityDetail"));
const MobilePortal = lazy(() => import("./pages/MobilePortal"));
const OperationApprovals = lazy(() => import("./pages/OperationApprovals"));

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, authError, retryAuth } = useAuth();
  const location = useLocation();
  if (loading) return <div role="status" className="p-7 text-sm text-ink-3">正在验证连接状态…</div>;
  if (authError && !user) {
    return (
      <div className="mx-auto max-w-md p-8">
        <ErrorState
          title="工作台连接校验失败"
          error={authError}
          onRetry={retryAuth ? () => void retryAuth() : undefined}
        />
      </div>
    );
  }
  if (!user) {
    const target = `${location.pathname}${location.search}${location.hash}`;
    return (
      <Navigate
        to={`${APP_ROUTES.connect}?returnTo=${encodeURIComponent(target)}`}
        replace
      />
    );
  }
  return <>{children}</>;
}

function CopilotRedirect() {
  const { conversationId } = useParams();
  return (
    <Navigate
      to={conversationId ? `/workbench/conversations/${conversationId}` : "/workbench"}
      replace
    />
  );
}

function WorkbenchTaskDetail() {
  return <TaskDetail readOnly />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ThemeProvider>
          <QueryProvider>
            <TooltipProvider>
              <ConfirmProvider>
                <ConfigurationReview />
                <Suspense
                  fallback={
                    <div role="status" aria-live="polite" className="p-6 text-sm text-ink-3">
                      正在加载页面…
                    </div>
                  }
                >
                  <Routes>
                    <Route path="/" element={<Navigate to={APP_ROUTES.workbench} replace />} />
                    <Route path="/login" element={<Navigate to={APP_ROUTES.connect} replace />} />
                    <Route path="/workbench/login" element={<Navigate to={APP_ROUTES.connect} replace />} />
                    <Route path={APP_ROUTES.connect} element={<Connect />} />
                    <Route element={<RequireAuth><WorkbenchShell /></RequireAuth>}>
                      <Route path="/workbench" element={<Workbench />} />
                      <Route path="/workbench/results" element={<Workbench />} />
                      <Route path={APP_ROUTES.workbenchSkills} element={<SkillLibraryPage />} />
                      <Route path={APP_ROUTES.workbenchMcp} element={<McpServices />} />
                      <Route path="/workbench/execution-runs/:id" element={<WorkbenchTaskDetail />} />
                      <Route path="/workbench/conversations/:conversationId" element={<Workbench />} />
                      <Route path="/projects/:id" element={<ProjectManagement />} />
                      <Route path="/projects" element={<ProjectManagement />} />
                      <Route path="/operation-approvals" element={<OperationApprovals />} />
                      <Route path="/reports/:taskId" element={<ReportReader />} />
                      <Route path="/vulnerabilities/:id" element={<VulnerabilityDetail />} />
                      <Route path="/mcp" element={<McpServices />} />
                      <Route path="/skills" element={<SkillLibraryPage />} />
                      <Route path="/experiences" element={<Navigate to="/skills" replace />} />
                    </Route>
                    <Route path="/mobile" element={<RequireAuth><MobilePortal /></RequireAuth>} />
                    <Route path="/copilot" element={<CopilotRedirect />} />
                    <Route path="/copilot/:conversationId" element={<CopilotRedirect />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
                <PenaiToaster />
              </ConfirmProvider>
            </TooltipProvider>
          </QueryProvider>
        </ThemeProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
